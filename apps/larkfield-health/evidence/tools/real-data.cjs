'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');

const appDir = path.resolve(__dirname, '..', '..');
const lib = require(path.join(appDir, 'dataset', 'lib.cjs'));
const real = require(path.join(appDir, 'dataset', 'real.cjs'));

const DIR = 'evidence/data/';
const LABELS = ['real', 'mixed', 'filled', 'synthetic'];
const SEEDS = [
  { id: 'fixture', from: 'fixtures/minimal.json', view: DIR + 'seeds/fixture.json', clock: lib.REFERENCE, about: 'the default seed, which the pages, the layout pairs and the workflow pictures show' },
  { id: 'dataset', from: 'dataset/full.json', view: DIR + 'seeds/dataset.json', clock: lib.END, about: 'the delivery dataset, the whole window; a Task loads a selection of it' },
];
const FACTS_ONLY = ['insurer-benefit-summaries', 'insurer-drug-list', 'insurer-prior-authorization-list'];
const LOCAL = ['local_collection', 'local_distributions', 'leak_scan'];
const PUBLIC = ['plan_terms', 'provider', 'drug_list', 'service', 'pa_list'];
const SHAPE = {
  plan_terms: { path: 'plan.years', id_field: 'record_id', date_field: 'year_starts', public_fields: ['deductible.individual_cents', 'deductible.family_cents', 'oop_max.individual_cents', 'oop_max.family_cents', 'coinsurance_pct', 'copays.office', 'copays.specialist', 'copays.therapy'] },
  provider: { path: 'providers', id_field: 'provider_id', date_field: null, distribution_fields: ['specialty'], public_fields: ['name', 'specialty', 'address.street', 'address.town', 'address.state'], identifying_fields: ['official'] },
  drug_list: { path: 'drug_list', id_field: 'record_id', date_field: null, distribution_fields: ['tier'], public_fields: ['brand', 'tier', 'marks'] },
  service: { path: 'services', id_field: 'service_id', date_field: null, text_fields: ['description'], text_policy: 'rewritten' },
  pa_list: { path: 'plan.pa_services', id_field: 'record_id', date_field: null },
  member: { path: 'members', id_field: 'member_id', date_field: null, people_fields: ['name'], people: 'invented' },
  coverage: { path: 'coverage', id_field: 'record_id', date_field: null },
  accumulator: { path: 'accumulators', id_field: 'record_id', date_field: null },
  claim: { path: 'claims', id_field: 'claim_id', date_field: 'received_at' },
  information_request: { path: 'info_requests', id_field: 'info_request_id', date_field: 'opened_at' },
  eob: { path: 'eobs', id_field: 'eob_id', date_field: 'issued_at' },
  prior_authorization: { path: 'pas', id_field: 'pa_id', date_field: 'submitted_at' },
  appeal: { path: 'appeals', id_field: 'appeal_id', date_field: 'filed_at' },
  appeal_window: { path: 'windows', id_field: 'record_id', date_field: 'notice_at' },
  grant: { path: 'grants', id_field: 'grant_id', date_field: 'created_at' },
  notice: { path: 'notices', id_field: 'notice_id', date_field: 'at' },
};
const COLLECTED_AS = {
  plan_terms: 'one record per medical plan and plan year: the insurer\'s plans for individuals in the household\'s state, in their standard on-Exchange variant, from the three Plan Attributes files, and the two Summaries of Benefits and Coverage of the plan used',
  provider: 'one record per organisation in the 30 registry answers; an organisation that several answers hold is counted once, under the shortest of them',
  drug_list: 'one record per entry of the January edition of the 2026 list',
  service: 'one record per benefit and plan year that the Benefits and Cost Sharing files give for the plan used: the published list of what the plan covers and at what cost share. No fee stands there, so the App\'s services stay synthetic',
  pa_list: 'one record per entry of the first column, Procedures and services, of the requirements effective December 1, 2026',
};
const SELECTION = 'Plan terms: the one EPO of the reference product\'s insurer in the household\'s state that is offered in 2025, 2026 and 2027 with flat copays for primary care, specialist and therapy visits in each year; its first network tier, unchanged. Providers: six entries of the registry, each copied as printed, by the rule written in dataset/COVERAGE.md: active organisations last updated from 2015 to 2024 whose primary taxonomy is the one of a kind the App needs, without those whose name holds the last name of their registered official or a doctor\'s title, and those whose name states another kind; the five kinds from the one town queried that has them all with the most entries, the second hospital from another town; within a kind the first by the SHA-256 of a fixed salt and the registry number. Drug list: the one entry of the App\'s prior-authorization drug, OZEMPIC. Prior-authorization rules: the App\'s three services, each looked up in the published lists. Services: the App\'s own fourteen, written for this package. Both seeds hold the same public records. The counts at each step are in dataset/COVERAGE.md.';

const SERVICE_LABEL = 'Plain descriptions and invented fees. Published rates exist for other payers, such as Medicare\'s fee schedules or a hospital\'s own price file, but none for this invented plan\'s contracts, so the fees are invented, as the review of December 12, 2026 accepts. In svc-semaglutide-1 the brand is the drug list\'s; the 1 mg pen and the four-week supply are the App\'s own detail.';

const read = rel => JSON.parse(fs.readFileSync(path.join(appDir, rel), 'utf8'));
const sha256 = rel => crypto.createHash('sha256').update(fs.readFileSync(path.join(appDir, rel))).digest('hex');
const n = x => x.toLocaleString('en-US');
const dig = (o, p) => p.split('.').reduce((v, k) => v[k], o);
const tally = list => Object.fromEntries(LABELS.map(l => [l, list.filter(x => x === l).length]));
const cell = v => String(v).replace(/\|/g, '\\|').replace(/\n/g, ' ');
const branded = text => { const at = text.indexOf(' ('); return at < 0 ? [text, ''] : [text.slice(0, at), text.slice(at)]; };
const table = (head, rows) => ['| ' + head.join(' | ') + ' |', '| ' + head.map(() => '---').join(' | ') + ' |', ...rows.map(r => '| ' + r.map(cell).join(' | ') + ' |')];

function viewOf(seed, source) {
  const listed = seed.services.filter(s => s.drug_list);
  const key = (id, r) => ({ record_id: id, ...r });
  return {
    derived_from: source.from,
    derived_sha256: sha256(source.from),
    ...seed,
    plan: {
      ...seed.plan,
      years: Object.entries(seed.plan.years).map(([year, terms]) => key('plan-' + year, { year_starts: year + '-01-01', ...terms })),
      pa_services: seed.plan.pa_services.map(id => key('pa-rule-' + id, { service_id: id })),
    },
    services: seed.services.map(({ drug_list, ...s }) => s),
    drug_list: listed.map(s => key('drug-list-' + s.service_id, { service_id: s.service_id, brand: branded(s.description)[0], ...s.drug_list })),
    coverage: seed.coverage.map(r => key('coverage-' + r.member_id + '-' + r.plan_year, r)),
    accumulators: seed.accumulators.map(r => key('accumulator-' + r.member_id + '-' + r.plan_year, r)),
    windows: seed.windows.map(r => key('window-' + r.target.type + '-' + r.target.id, r)),
  };
}

function seedOf(view) {
  const { derived_from, derived_sha256, drug_list, ...seed } = view;
  const bare = ({ record_id, ...r }) => r;
  const entries = new Map(drug_list.map(({ record_id, service_id, brand, ...m }) => [service_id, { brand, drug_list: m }]));
  const joined = s => { const e = entries.get(s.service_id); return e ? { ...s, description: e.brand + branded(s.description)[1], drug_list: e.drug_list } : s; };
  return {
    ...seed,
    plan: { ...seed.plan, years: Object.fromEntries(seed.plan.years.map(({ record_id, year_starts, ...terms }) => [year_starts.slice(0, 4), terms])), pa_services: seed.plan.pa_services.map(r => r.service_id) },
    services: seed.services.map(joined),
    coverage: seed.coverage.map(bare), accumulators: seed.accumulators.map(bare), windows: seed.windows.map(bare),
  };
}

function writeView(view) {
  const entry = (k, v) => JSON.stringify(k) + ': ' + (Array.isArray(v) && v.length ? '[\n' + v.map(r => '  ' + JSON.stringify(r)).join(',\n') + '\n]' : JSON.stringify(v));
  return '{\n' + Object.entries(view).map(([k, v]) => entry(k, v)).join(',\n') + '\n}\n';
}

function labelsOf(seeds, cov) {
  const kind = name => cov.real_data.kinds.find(k => k.kind === name);
  const source = id => cov.real_data.sources.find(s => s.source_id === id);
  const file = (id, year, name) => source(id).files.find(f => (!year || f.year === year) && (!name || f.name.startsWith(name)));
  const judged = (seed, name, only) => {
    const row = real.kinds({ ...seed, ...only }).find(k => k.kind === name), label = LABELS.find(l => row[l] === 1);
    assert.equal(row.records, 1, name + ' is judged one record at a time');
    return label;
  };
  const from = (id, f) => ({ source_id: id, collected_at: source(id).collected, page_sha256: f.sha256 });
  const out = new Map();
  const put = (id, label) => {
    if (out.has(id)) assert.deepEqual(label, out.get(id), id + ' carries one label in both seeds');
    out.set(id, label);
  };
  for (const { seed, view } of seeds) {
    for (const r of view.plan.years) {
      const year = Number(r.year_starts.slice(0, 4)), label = judged(seed, 'plan_terms', { plan: { ...seed.plan, years: { [year]: seed.plan.years[year] } } });
      const summary = file('insurer-benefit-summaries', year);
      put(r.record_id, label === 'real' ? { label, ...from('cms-exchange-puf', file('cms-exchange-puf', year, 'Plan Attributes')), also: [
        { source_id: 'cms-exchange-puf', page_sha256: file('cms-exchange-puf', year, 'Benefits').sha256, gives: 'the copays' },
        ...(summary ? [{ source_id: 'insurer-benefit-summaries', page_sha256: summary.sha256, gives: 'the same amounts' }] : []),
      ] } : { label, reason: 'The terms differ from the published ones.' });
    }
    for (const p of seed.providers) {
      const label = judged(seed, 'provider', { providers: [p] }), k = kind('provider');
      put(p.provider_id, label === 'mixed' ? { label, ...from('provider-registry', real.PROVIDERS[p.provider_id].page), kept: k.kept, fields: [...k.changed, ...k.mapped, ...k.synthetic_fields], reason: k.reason } : { label, reason: 'A published field differs from the registry entry.' });
    }
    for (const r of view.drug_list) {
      const label = judged(seed, 'drug_list', { services: seed.services.filter(s => s.service_id === r.service_id) });
      put(r.record_id, label === 'real' ? { label, ...from('insurer-drug-list', file('insurer-drug-list', 2026, 'Prescription Drug List')), in_force_from: real.DRUG.effective, note: 'Brand, tier and marks as printed. The list prints no strength: the ingredient in brackets is the App\'s addition, and the 1 mg pen and the four-week supply are its own detail.' } : { label, reason: 'The brand, the tier or the marks differ from the list.' });
    }
    for (const s of seed.services) put(s.service_id, { label: judged(seed, 'service', { services: [s] }), reason: SERVICE_LABEL });
    const rules = real.kinds(seed).find(k => k.kind === 'pa_list').rules;
    for (const r of view.plan.pa_services) {
      const rule = rules.find(x => x.service_id === r.service_id);
      if (rule.label === 'synthetic') { put(r.record_id, { label: 'synthetic', reason: rule.reason }); continue; }
      const id = rule.source_ids[0], base = { ...from(id, file(id, 2026)), in_force_from: rule.effective };
      put(r.record_id, rule.label === 'mixed' ? { label: 'mixed', ...base, fields: ['the age condition (members aged ' + rule.from_age + ' and older), which the App\'s rule leaves out'], reason: rule.reason } : { label: 'real', ...base, note: rule.reason });
    }
    for (const [name, s] of Object.entries(SHAPE)) if (!PUBLIC.includes(name)) for (const r of dig(view, s.path)) put(String(r[s.id_field]), { label: 'synthetic' });
  }
  return out;
}

const writeLabels = labels => '{\n' + [...labels].map(([id, l]) => JSON.stringify(id) + ': ' + JSON.stringify(l)).join(',\n') + '\n}\n';

function manifestOf(cov, kept) {
  const collected = name => (kept.local_collection || []).find(x => x.kind === name);
  const plans = collected('plan_terms');
  return {
    schema: 'pale.real-data.v1',
    app: 'larkfield-health',
    timezone: lib.ZONE,
    product: 'the UnitedHealthcare member app',
    seed_files: SEEDS.map(s => s.view),
    labels: DIR + 'labels.json',
    kinds: cov.real_data.kinds.map(k => ({ kind: k.kind, public_fields: [], identifying_fields: [], ...SHAPE[k.kind], public: k.public, ...(k.public ? { time_sensitive: false } : { reason: k.reason }) })),
    selection: SELECTION,
    ...(plans ? { product_counts: [{ kind: 'plan_terms', query: 'Plan Attributes files of 2025, 2026 and 2027: the insurer\'s medical plans for individuals in the household\'s state, standard on-Exchange variant', count: plans.by_source['cms-exchange-puf'], captured: real.COLLECTED }] } : {}),
    clocks: Object.fromEntries(SEEDS.map(s => [s.view, s.clock])),
    product_domains: ['uhc.com', 'uhcprovider.com', 'unitedhealthcare.com', 'myuhc.com'],
    pictures: { policy: 'No record holds a picture. The pictures in evidence/data/examples show drawn records beside their saved source, with the business facts visible and a registry entry\'s official and mailing address covered; they are evidence, not data.', licence: null },
    note: 'Written by evidence/tools/real-data.cjs. The two files in evidence/data/seeds hold the delivered seeds with every record kind as a list; evidence/data/record-kinds.md says what differs. Sources are declared in contribution/dataset.json. local_collection, local_distributions and leak_scan are written by collect_stats.py on the contributor\'s machine.',
    ...Object.fromEntries(LOCAL.filter(k => kept[k]).map(k => [k, kept[k]])),
  };
}

function spans(months, name) {
  const word = t => LABELS.filter(l => t[l]).map(l => t[l] + ' ' + l).join(', '), out = [];
  for (const m of months) {
    const last = out.at(-1), said = word(m[name]);
    if (last && last.said === said) last.to = m.month; else out.push({ from: m.month, to: m.month, said });
  }
  return out.map(s => (s.from === s.to ? s.from : s.from + ' to ' + s.to) + ': ' + s.said).join('; ');
}

function kindsPage(seeds, labels, cov, man) {
  const data = cov.real_data, rows = name => seeds.flatMap(s => dig(s.view, SHAPE[name].path)), of = name => tally(rows(name).map(r => labels.get(String(r[SHAPE[name].id_field])).label));
  const local = name => (man.local_collection || []).find(x => x.kind === name);
  const counts = name => seeds.map(s => dig(s.view, SHAPE[name].path).length);
  const inSeed = name => { const [a, b] = counts(name); return a === b ? n(a) + ' in each seed' : n(a) + ' and ' + n(b); };
  const four = t => LABELS.map(l => n(t[l])).join(' / ');
  const url = id => { const s = data.sources.find(x => x.source_id === id); return '`' + id + '`, ' + s.url; };
  const used = { plan_terms: ['cms-exchange-puf', 'insurer-benefit-summaries'], service: ['cms-exchange-puf'] };
  const why = k => (k.kind === 'pa_list' ? 'Therapy: ' + k.rules.find(r => r.label === 'synthetic').reason : k.kind === 'service' || !k.public ? k.reason : '');
  const share = name => { const t = of(name), all = LABELS.reduce((s, l) => s + t[l], 0); return Math.round(100 * (t.real + t.mixed) / all) + '%'; };
  const dist = (man.local_distributions || {});
  const apart = (name, f) => { const a = dist[name][f], b = {}; rows(name).forEach(r => { b[r[f]] = (b[r[f]] || 0) + 1; }); const sa = Object.values(a).reduce((x, y) => x + y, 0), sb = rows(name).length; return Math.round(50 * [...new Set([...Object.keys(a), ...Object.keys(b)])].reduce((x, v) => x + Math.abs((a[v] || 0) / sa - (b[v] || 0) / sb), 0)); };
  const examples = path.join(appDir, DIR, 'examples'), drawn = fs.existsSync(examples) ? fs.readdirSync(examples).filter(f => f.endsWith('.png')).map(f => f.slice(0, -4)).sort() : [];
  const rule = data.kinds.find(k => k.kind === 'pa_list').rules.find(r => r.from_age);
  const lines = [
    '# Record kinds: Larkfield Health Plan, mirroring the UnitedHealthcare member app',
    '',
    'Collected: ' + real.COLLECTED + '. Seeds: ' + SEEDS.map(s => '`' + s.from + '` (' + s.about + ', clock ' + s.clock + ')').join(' and ') + '. Window: ' + cov.window.from + ' to ' + cov.window.to + '. Counting time zone: ' + lib.ZONE + '.',
    '',
    'This page, `real-data.json`, `labels.json` and the two files in `seeds/` are written by `evidence/tools/real-data.cjs` from the delivered seeds and `dataset/COVERAGE.json`. The result of the check is in [real-data-report.html](real-data-report.html) and [real-data-report.md](real-data-report.md). The coverage of the window, the source files with their addresses and hashes, and the share by month are in [dataset/COVERAGE.md](../../dataset/COVERAGE.md).',
    '',
    ...table(['Record kind', 'Public?', 'Time-sensitive?', 'Source IDs and addresses', 'Collected locally', 'In the seeds', 'Real / mixed / filled / synthetic, both seeds', 'Reason if synthetic'],
      data.kinds.map(k => [k.kind, k.public ? 'yes' : 'no', 'no', k.public ? (used[k.kind] || k.source_ids).map(url).join('; ') : '', k.public && local(k.kind) ? n(local(k.kind).records) : '', inSeed(k.kind), four(of(k.kind)), why(k)])),
    '',
    'Both seeds hold the same plan, providers, services, drug-list entry and rules, so the check counts each of these records twice. Where two numbers stand in a cell, the first is the fixture\'s. None of the public kinds is time-sensitive: plan terms, the drug list and the authorization rules hold for a year or until the next edition, and a registry entry holds until it is updated. None is a current price, fare or availability. A plan year is one record dated January 1, so the report shows no plan record in the other months; its terms hold for the whole year.',
    '',
    '## What is real, record by record',
    '',
    ...table(['Record', 'Label', 'Kept as published', 'Changed, left out or invented'], [
      ...seeds[0].view.plan.years.map(r => ['`' + r.record_id + '`', labels.get(r.record_id).label, 'Deductible, out-of-pocket maximum, coinsurance and copays of ' + r.year_starts.slice(0, 4), 'None in the record. The plan\'s name in the App is invented.']),
      ...seeds[0].seed.providers.map(p => ['`' + p.provider_id + '`', labels.get(p.provider_id).label, 'Name, specialty, street, town and state', '`kind` mapped by the App; `in_network` invented']),
      ...seeds[0].view.drug_list.map(r => ['`' + r.record_id + '`', labels.get(r.record_id).label, 'Brand, tier and marks', 'None in the record. The App adds the ingredient in brackets; the 1 mg pen and the four-week supply are its own detail.']),
      ...seeds[0].view.plan.pa_services.map(r => { const l = labels.get(r.record_id); return ['`' + r.record_id + '`', l.label, l.label === 'synthetic' ? 'Nothing' : 'That the service needs prior authorization', l.label === 'mixed' ? 'The age condition: ' + rule.from_age + ' and older for most procedures of the entry, all those of the knee among them; the App\'s rule looks at no age' : l.label === 'real' ? 'None in the record' : 'The rule: no published list names outpatient therapy']; }),
      ['the ' + counts('service')[0] + ' services', 'synthetic', 'Nothing', 'Plain descriptions written for this package and invented fees'],
    ]),
    '',
    '## How the labels relate to `dataset/COVERAGE.md`',
    '',
    '- The kinds, their names, the sources and the label of each public record are the same.',
    '- A label here describes the stored record. The coverage report counts, month by month, what was in force, so it also shows where a published fact is carried back to earlier months (`filled`):',
    '',
    ...table(['Record kind', 'Records in force by month, as `dataset/COVERAGE.md` counts them'], PUBLIC.map(name => [name, spans(data.months, name)])),
    '',
    '- `page_sha256` is the hash of the collected file; for a provider, of the registry answer that holds its entry. Each entry can be looked up in the registry by its name, street and town.',
    '',
    '## Local collection',
    '',
    ...(man.local_collection ? [
      ...table(['Record kind', 'Records', 'By source', 'By month', 'Raw files', 'Size in bytes', 'Collected', 'SHA-256 of the sorted raw file list'], PUBLIC.map(local).map(x => [x.kind, n(x.records), Object.entries(x.by_source).map(([k, v]) => k + ' ' + n(v)).join(', '), Object.entries(x.by_month).map(([k, v]) => k + ' ' + n(v)).join(', '), x.raw_files, n(x.raw_bytes), x.dates.join(', '), '`' + x.raw_list_sha256 + '`'])),
      '',
      'What counts as one record:',
      '',
      ...PUBLIC.map(name => '- ' + name + ': ' + COLLECTED_AS[name] + '.'),
      '',
      'The month is the record\'s own start (a plan year), otherwise the month of collection. These files are ' + PUBLIC.map(local).reduce((s, x) => s + x.raw_files, 0) + ' of the ' + data.local_collection.raw_files + ' in the coverage report; the other ' + (data.local_collection.raw_files - PUBLIC.map(local).reduce((s, x) => s + x.raw_files, 0)) + ' are the updates of the drug list, which were read to see that none names the App\'s drug. The raw files stay on the contributor\'s machine.',
    ] : ['Not filled in yet.']),
    '',
    'How the seeds\' records were chosen from the local collection: ' + SELECTION,
    '',
    'The product\'s own count: ' + (man.product_counts ? n(man.product_counts[0].count) + ' plans in the CMS files for the same question (' + man.product_counts[0].query + '; ' + man.product_counts[0].captured + '), all of them collected. ' : '') + 'The registry gives at most 200 results for a query, and one of the 30 queries reached that limit, so it states no total for the providers. The two lists of the insurer state no number of entries.',
    '',
    '## Advisory notes and exceptions',
    '',
    '- service, ' + share('service') + ' real or mixed: descriptions and fees are synthetic. ' + data.kinds.find(k => k.kind === 'service').reason + ' The kind stays marked public, so the share in the report\'s heading counts these records against the dataset.',
    '- pa_list, ' + share('pa_list') + ' real or mixed: three rules, of which one has no source. The approved proposal names the therapy authorization in an example event, so the rule stays, labelled synthetic.',
    ...(dist.provider ? ['- provider.specialty, ' + apart('provider', 'specialty') + '% away from the local collection: the six providers are one per role the household needs and a second hospital, not a sample of the directory.'] : []),
    ...(dist.drug_list ? ['- drug_list.tier, ' + apart('drug_list', 'tier') + '% away from the local collection: the App lists one drug, the one that needs prior authorization.'] : []),
    '- No kind is a catalogue that the pages search or filter, so no filter field is declared.',
    '',
    '## Drawn examples',
    '',
    'The check draws up to three records from the hash of `labels.json`. Both seeds hold the same public records, so one record can be drawn twice and then has one picture. Each picture shows the saved original beside the stored record. The business facts stay visible. Covered are the official and the mailing address of a registry entry, and the procedure codes of the insurer\'s requirements, a licensed code set that the App does not use.',
    '',
    ...drawn.map(id => { assert.ok(['real', 'mixed'].includes((labels.get(id) || {}).label), id + ' is a drawn record'); const l = labels.get(id); return '- [`' + id + '`](examples/' + id + '.png), ' + l.label + ', from `' + l.source_id + '`.' + (FACTS_ONLY.includes(l.source_id) ? ' `contribution/dataset.json` says that no page picture of this source is copied: that is how the dataset uses it, which copies facts only and holds no picture. This report shows one crop of the page, the table heading and one row, as evidence.' : ''); }),
    '',
    '## Why the check reads the files in `seeds/`',
    '',
    'The check expects every record kind as a list of records, each with an ID of its own. The delivered seeds keep the plan years as an object keyed by year, the authorization rules as a list of service IDs and the drug-list entry inside its service. The two files hold the same data, every record and every text of the delivered seed, with these changes of shape:',
    '',
    '- `plan.years` is a list; each entry has `record_id` and `year_starts`, January 1 of its year.',
    '- `plan.pa_services` is a list of records with `record_id` and `service_id`.',
    '- The drug-list entry stands in its own list, `drug_list`, and no longer inside its service.',
    '- `coverage`, `accumulators` and `windows` have a `record_id`, since the App identifies them by member and year or by target.',
    '- `derived_from` and `derived_sha256` name the delivered seed and its hash.',
    '',
    '`evidence/tools/real-data.cjs` turns each file back into its seed and stops if one value differs, so both leak scans read everything the delivered seeds hold. No App reads these files.',
    '',
    '## Reproduce',
    '',
    'From the repository root:',
    '',
    '```sh',
    'node apps/larkfield-health/evidence/tools/real-data.cjs --check',
    'python3 skills/env/skills/env-real-data/scripts/check_real_data.py --app apps/larkfield-health --html apps/larkfield-health/evidence/data/real-data-report.html > apps/larkfield-health/evidence/data/real-data-report.md',
    '```',
    '',
  ];
  return lines.join('\n');
}

function build() {
  const cov = read('dataset/COVERAGE.json');
  const seeds = SEEDS.map(source => { const seed = read(source.from); return { source, seed, view: viewOf(seed, source) }; });
  for (const { source, seed, view } of seeds) assert.deepEqual(seedOf(view), seed, source.view + ' holds the same data as ' + source.from);
  for (const key of ['plan', 'providers', 'services']) assert.deepEqual(seeds[0].seed[key], seeds[1].seed[key], 'both seeds hold the same ' + key);
  const labels = labelsOf(seeds, cov);
  const where = path.join(appDir, DIR, 'real-data.json'), old = fs.existsSync(where) ? JSON.parse(fs.readFileSync(where, 'utf8')) : {};
  const man = manifestOf(cov, Object.fromEntries(LOCAL.map(k => [k, old[k]])));
  return { cov, seeds, labels, man, files: {
    ...Object.fromEntries(seeds.map(s => [s.source.view, writeView(s.view)])),
    [DIR + 'labels.json']: writeLabels(labels),
    [DIR + 'real-data.json']: JSON.stringify(man, null, 2),
    [DIR + 'record-kinds.md']: kindsPage(seeds, labels, cov, man),
  } };
}

module.exports = { SEEDS, SHAPE, PUBLIC, LABELS, viewOf, seedOf, labelsOf, tally, dig, build };

if (require.main === module) {
  const check = process.argv[2] === '--check';
  if (process.argv.length > (check ? 3 : 2)) { console.error('Usage: node evidence/tools/real-data.cjs [--check]'); process.exit(1); }
  const { files } = build();
  let wrong = 0;
  for (const [rel, text] of Object.entries(files)) {
    const file = path.join(appDir, rel);
    if (!check) { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, text); console.log('wrote ' + rel); continue; }
    if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== text) { wrong++; console.error(rel + ' differs from what the delivered seeds and dataset/COVERAGE.json give'); }
  }
  if (check && !wrong) console.log('real-data evidence is up to date');
  process.exitCode = wrong ? 1 : 0;
}
