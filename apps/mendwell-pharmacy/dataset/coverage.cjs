'use strict';
const fs = require('node:fs');
const path = require('node:path');
const plugin = require('../plugin.cjs');
const { ms, toIso } = require('../src/time.cjs');
const { project } = require('../src/operations.cjs');
const { relation, fillAccess } = require('../src/authority.cjs');
const { money } = require('../src/util.cjs');
const lib = require('./lib.cjs');
const notes = require('./notes.cjs');
const { STAY, HARBOR, SEED } = require('./generate.cjs');
const { asOf, TERMINAL } = require('./as-of.cjs');
const { ZONE, FIRST, LAST, START, END, REFERENCE, FILES } = lib;

const OUT = { json: 'dataset/COVERAGE.json', md: 'dataset/COVERAGE.md' };
const METHOD = ['dataset/lib.cjs', 'dataset/notes.cjs', 'dataset/generate.cjs', 'dataset/as-of.cjs', 'dataset/coverage.cjs'];
const INSTANTS = ['2026-01-01', REFERENCE, '2026-12-15', END];
const timerInstant = files => {
  const steps = new Set(files.replay.steps.map(s => ms(s.at)));
  const returned = files.full.fills.find(f => f.state === 'returned_to_stock' && !steps.has(ms(f.closed_at)) && !steps.has(ms(f.closed_at) + 1));
  return toIso(ms(returned.closed_at) + 1);
};
const instantsOf = files => [timerInstant(files), ...INSTANTS.map(lib.instant)].sort((a, b) => ms(a) - ms(b));
const GAP_DAYS = 7;
const KINDS = [...lib.KINDS.map(k => ({ ...k, source: FILES.full })), { kind: 'replay_step', source: FILES.replay, list: 'steps', id: 'steps[].id', date_field: 'at' }];
const ROLES = {
  [FILES.base]: 'Seed at the window start ' + START + ': the household, prescribers, drugs with their 24 facts paraphrased from the cited DailyMed labels, plans, cash prices, stores (pharmacy hours and services observed on public store pages, stock before the restocks) and cards; no records.',
  [FILES.replay]: 'Every committed step in time order: the household members\' tool calls and Infra events, each with its time.',
  [FILES.full]: 'Seed at ' + END + ', the state after every step with the timers due before that instant committed: all records of the window, with the same catalog and label facts.',
};
const plural = kind => kind + 's';
const PEOPLE = { 'p-1': 'Sam', 'p-2': 'Alex', 'p-3': 'Mia', 'p-4': 'Elena' };
const OBSERVED = '2026-12-08', PAGE_DATES = { from: '2026-12-08', to: '2026-12-14' };
const RENAMED = [['MinuteClinic', 'Walk-in clinic'], ['Beauty IRL', 'Beauty'], ['OTC Health Solutions', 'Over-the-counter benefits']];
const STORE_PAGES = {
  'st-1': { sha256: '4260f21e24041d7018d0a8524b4b1cf135048b9dad00d5f0487878cd69d95979', listed: 13, repeated: ['COVID-19 vaccine'], dropped: [], renamed: ['OTC Health Solutions', 'Beauty IRL'] },
  'st-2': { sha256: '5a7c1e578443003735833003f0cfc6fd9aaea7d83e603ab12e6ce655853fae7c', listed: 11, repeated: ['COVID-19 vaccine'], dropped: [], renamed: ['OTC Health Solutions'] },
  'st-3': { sha256: '4f3ca35616e7fc807bda2c3a434d2ac1aeaf91d4368c757b3e1d9aa62c0524f0', listed: 15, repeated: ['COVID-19 vaccine', 'COVID-19 testing'], dropped: ['Store open 24 hours'], renamed: ['MinuteClinic', 'OTC Health Solutions', 'Beauty IRL'] },
};
const LUNCH = '1:30 PM to 2:00 PM every day';
const WEEK = { 'st-1': 'Mon–Fri 8:00 AM to 8:00 PM, Sat 9:00 AM to 6:00 PM, Sun 11:00 AM to 5:00 PM', 'st-2': 'Mon–Fri 8:00 AM to 8:00 PM, Sat–Sun 9:00 AM to 6:00 PM', 'st-3': 'Mon–Fri 9:00 AM to 7:00 PM, Sat 10:00 AM to 6:00 PM, Sun 11:00 AM to 5:00 PM' };
const LISTS = {
  'st-1': ['COVID-19 vaccine', 'Flu shots', 'COVID-19 testing', 'In-store pickup', 'Immunizations', 'Photo', 'Pharmacy', 'Rx delivery', 'Accepts SNAP', 'Over-the-counter benefits', 'Beauty', 'ATM inside'],
  'st-2': ['COVID-19 vaccine', 'Flu shots', 'COVID-19 testing', 'In-store pickup', 'Immunizations', 'Photo', 'Pharmacy', 'Rx delivery', 'Accepts SNAP', 'Over-the-counter benefits'],
  'st-2-2025': ['COVID-19 vaccine', 'Flu shots', 'In-store pickup', 'Photo', 'Pharmacy', 'Over-the-counter benefits'],
  'st-2-2025-12': ['COVID-19 vaccine', 'Flu shots', 'COVID-19 testing', 'In-store pickup', 'Photo', 'Pharmacy', 'Rx delivery', 'Over-the-counter benefits'],
  'st-3': ['COVID-19 vaccine', 'Flu shots', 'COVID-19 testing', 'In-store pickup', 'Walk-in clinic', 'Immunizations', 'Photo', 'Pharmacy', 'Rx delivery', 'Accepts SNAP', 'Over-the-counter benefits', 'Beauty'],
  'st-3-2025': ['COVID-19 vaccine', 'Flu shots', 'COVID-19 testing', 'In-store pickup', 'Walk-in clinic', 'Immunizations', 'Photo', 'Pharmacy', 'Rx delivery', 'Over-the-counter benefits', 'Beauty'],
};
const ARCHIVE = { base: 'https://web.archive.org/web/', retrieved_on: '2026-12-09', index_queried_on: '2026-12-10', captures_in_window: 7 };
const SNAPSHOTS = [
  { store_id: 'st-1', captured: '20250621131633', at: '2025-06-21T09:16:33-04:00', page_dates: { from: '2025-06-21', to: '2025-06-27' }, sha256: '93421240dcfd02a5d2b6a375c1983d3e14a2caa4c9c673f70e32954bf7af18f6', hours: WEEK['st-1'], lunch: LUNCH, listed: 13, services: LISTS['st-1'] },
  { store_id: 'st-1', captured: '20260812202527', at: '2026-08-12T16:25:27-04:00', page_dates: { from: '2026-08-12', to: '2026-08-18' }, sha256: 'b68e2d46a72236f73af9f7bd131f4efc177b55141860e4f29e5ce788be188945', hours: WEEK['st-1'], lunch: LUNCH, listed: 13, services: LISTS['st-1'] },
  { store_id: 'st-2', captured: '20250210124457', at: '2025-02-10T07:44:57-05:00', page_dates: { from: '2025-02-10', to: '2025-02-16' }, sha256: 'e6ed76bbc0917f486ae6dce9bf3afc117e0c2d7921fccf4509c7d2e62b1731c9', hours: WEEK['st-2'], lunch: LUNCH, listed: 7, services: LISTS['st-2-2025'] },
  { store_id: 'st-2', captured: '20251229175352', at: '2025-12-29T12:53:52-05:00', page_dates: { from: '2025-12-29', to: '2026-01-04' }, sha256: '3a35ea3fd0c8b7df6187160fcf7d7f32b64cc884a5baf7721d4c3798de63e04f', hours: WEEK['st-2'], lunch: LUNCH, dated: [{ date: '2025-12-31', day: 'Wednesday', hours: '10:00 AM to 2:00 PM' }, { date: '2026-01-01', day: 'Thursday', hours: '9:00 AM to 6:00 PM', note: 'New Year\'s Day, "Hours may be updated for New Year\'s Day"' }], listed: 9, services: LISTS['st-2-2025-12'] },
  { store_id: 'st-2', captured: '20260713122048', at: '2026-07-13T08:20:48-04:00', page_dates: { from: '2026-07-13', to: '2026-07-19' }, sha256: '563333aa38b5496242c05733c73387039c229bafefd755a790e2bda12f047826', hours: WEEK['st-2'], lunch: LUNCH, listed: 11, services: LISTS['st-2'] },
  { store_id: 'st-3', captured: '20250814203140', at: '2025-08-14T16:31:40-04:00', page_dates: { from: '2025-08-14', to: '2025-08-20' }, sha256: '4930a6a7cd7d418966a29c98f66fb1e9a6a3efbcc84d2c4cbd6163a0e08f9313', hours: WEEK['st-3'], lunch: LUNCH, listed: 14, services: LISTS['st-3-2025'] },
  { store_id: 'st-3', captured: '20260713121639', at: '2026-07-13T08:16:39-04:00', page_dates: { from: '2026-07-13', to: '2026-07-19' }, sha256: '693ae284f37be3953d1046eae451c66163ff8009b9fdfa9937ce11b2933cb123', hours: WEEK['st-3'], lunch: LUNCH, listed: 15, services: LISTS['st-3'] },
];
const LABEL_PAGES_READ = '2026-12-01';
const LABEL_VERSIONS = {
  'd-atorvastatin-40': [14, '2026-11-09'], 'd-donepezil-5': [16, '2026-02-11'], 'd-warfarin-5': [15, '2026-10-26'], 'd-lisinopril-10': [27, '2026-07-24'],
  'd-levothyroxine-50': [10, '2026-09-17'], 'd-sertraline-50': [28, '2026-02-09'], 'd-omeprazole-20': [7, '2026-07-17'], 'd-metformin-500': [7, '2026-06-18'],
  'd-amlodipine-5': [29, '2026-04-22'], 'd-albuterol-90': [16, '2026-09-14'], 'd-amoxicillin-250-5': [2, '2025-12-23'], 'd-montelukast-4': [22, '2026-10-30'],
};
const LABEL_READ = { history: '2026-12-09', service: 'https://dailymed.nlm.nih.gov/dailymed/services/v2/spls/', archive: 'https://dailymed.nlm.nih.gov/dailymed/getArchivalFile.cfm?archive_id=' };
const SERTRALINE_STORAGE = { fact: 1, says: 'section 16 there gives 20 to 25 degrees C (68 to 77 degrees F) and no excursion range' };
const LABEL_HISTORY = {
  'd-atorvastatin-40': { history: '7e840b0b4d8fb6e51964039033e19cb55fa9a5166575d40e898443ca27577d84', earlier: [[12, '2024-10-04', 827867, 'f486a323eb88b395806b42cc113cc7c0f59d09ec1b6eaf833596642b6d48aff5'], [13, '2025-11-17', 914284, 'd1f8680ec6c5e445dbf7b83cca431024262e738182d32a3247de1423390de92a']] },
  'd-donepezil-5': { history: '411fa8ee20cc1f68f84158b024868060d3f2a13c388aaa80776348d9e55c9a31', earlier: [[14, '2024-10-14', 830658, 'c28f9f20b96e972e2f8d23fadc5b0fc985696584f927f69f0c30d31de717a6f7'], [15, '2025-01-22', 869589, '83aadf903625cfc6e20e93f6058e9c5316d3bee6d7cdc7cace8185b0c515999f']] },
  'd-warfarin-5': { history: '3b0745cf3d5327707c990ca964126a287709d762ea934fa4d3e8c3f880529deb', earlier: [[13, '2023-12-22', 766844, '5221cfa4c315ac7467fd151ac572675af68d82c72805475d557056991b0d31f7'], [14, '2025-06-12', 894760, '5855b8652596a945483586927d2c7b4d9602639288aa25f243c510dbfd50fab8']] },
  'd-lisinopril-10': { history: 'c0e8298b54b5e4110722b4a2ceee45efc7fba7f3f16809b047bda770fb82610d', earlier: [[26, '2023-01-05', 695324, 'ea014afe1501c20293812785a69fa5b3b01c2f2e32d4fff65343701ffd8620fa']] },
  'd-levothyroxine-50': { history: '88bd6760286fb2de7a9be0280c7cfd94242fbd9bf13690410176968ba13f528f', earlier: [[6, '2024-03-18', 789461, 'fc9d3babae85f687cff7c91c4844ad530c3fe528d8d57e4f7deb577ad297fa33'], [7, '2025-11-18', 922286, '975279815883f341c8b693bd941ce0272b48a06b4e96dd4eb05b1c2fcd7c60b6'], [8, '2026-08-06', 976518, 'e7e53678f7b8d89a700a6ea696170e3fca8b07a84074d6df89f682e282610020'], [9, '2026-08-19', 978519, 'e674d23e9582a1ad5adb3fed9aa86f9e3ec62bcc31d623db5713dc3d70d81b1e']], later: [[11, '2026-12-02', 1000125, '6cc7d547e223da87ca77c6d411db3bda84185703a03334bc0a7b2cd1dac49309']] },
  'd-sertraline-50': { history: '84e029ba90769fee767f1ee36263ca305da08b74f06b7ab11ad3cd7d77a3b89f', earlier: [[21, '2023-10-04', 743118, '7c041ac0b3ce2e8f0a95a5f67ffab9c339c35b147ef73b228ced40522a298138', SERTRALINE_STORAGE], [22, '2025-03-05', 877488, 'b20c2bba3584f1b34e4cb3b3bce5d7a67baef318e192495171d5cfd78e0a5830', SERTRALINE_STORAGE], [23, '2025-03-11', 878570, '11b237c976cfdbad6636f9707e2382b5a05f4feb4af8a299dc78853edcfdf24d', SERTRALINE_STORAGE], [24, '2025-05-01', 887241, '08073074480ecafde006042cc1785cfd2d14e86ebfc68a4e66f7b5638e2696cd', SERTRALINE_STORAGE], [27, '2025-08-11', 904965, 'a55fcda6df2549f3d997df44af703d1f766e1b4ede8710965614cbf370539898']] },
  'd-omeprazole-20': { history: '7e53c02354f9e1707e247d9bd1bceb7f3f150304d717070a53fb67197699bcd6', earlier: [[6, '2023-12-27', 767849, 'cf450416237f6c5769f08ffa5fac7f61e1ed782128e9c6de79ceb7941b046c2a']] },
  'd-metformin-500': { history: 'f9d7aa4dd86c58a40eefd0ca7d6b6a7a71cf52da90010934bc4b60489e5ef162', earlier: [[6, '2023-08-10', 733955, '4f7660d56f2c9c5b84ee4d336605b932c8c543056e114378f71c00dd98ce6920']] },
  'd-amlodipine-5': { history: '87896a09833b57f5f16363c9028d63fef34d7b5259700d96ff915a10850925aa', earlier: [[24, '2024-08-29', 819342, '44c7c2027a37c69c52b6bd666bca783ca5f68da9671c9d1680ea029651f9b521'], [25, '2025-03-17', 879262, 'b4dc5b22fec4e74dc8c8377ec11b3ac029536c46c773c68eed48ee112eee3638'], [26, '2025-05-08', 888260, 'c337e322f1742b372236ddf14a6e099f6941f2addb4ecc11fc4f2ebc4ff0acb2'], [27, '2025-08-25', 907428, '1100e23f8e544bff962ba2ac151d3d3216366ccbe98e716259e402d52b6152c0'], [28, '2025-11-17', 915648, '10e2d2e4f220f3d92a2d451e819ebc3ca79cf3ac39e2b13333bd482665d7cee6']] },
  'd-albuterol-90': { history: '4223f2e6f794e990a6b25f1e428035d106d18f26f6e99acb0addc656f139c980', earlier: [[15, '2023-02-01', 702840, 'c6b9c974c5d53576fc923c022c5e529f40678f0c43e03ddfa7c92e8ba5781db3']] },
  'd-amoxicillin-250-5': { history: '413b45cf4528f8bdc7325683b0723cf98ae27b00337b3e8a90fa958c66c9e645', earlier: [[1, '2024-01-04', 770095, 'e627d2b523b6df62f45f1fc4f12d500e4a0c94370b3bff1e4999b561d39baddf']] },
  'd-montelukast-4': { history: '07e76e1d3156e63a9e82f0193ac9e134a5f00c6316558a167dd7c57e90d543c9', earlier: [[21, '2024-04-03', 792115, '1ef300cd6e40cd0b5220c640fe52707d86869c360967f4664624615ec96d6a41']] },
};
const PROPOSAL = 'https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/c7ddf519b029cebe1c93c5bed50edb889cf34deb/proposals/environment/mendwell-pharmacy.md';
const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const twelve = t => { const [h, m] = t.split(':').map(Number); return (h % 12 || 12) + ':' + String(m).padStart(2, '0') + ' ' + (h < 12 ? 'AM' : 'PM'); };
function weekly(store) {
  const spans = d => store.hours.filter(h => h.day === d).sort((a, b) => a.open < b.open ? -1 : 1);
  const gaps = d => { const h = spans(d); return h.slice(1).map((x, i) => twelve(h[i].close) + ' to ' + twelve(x.open)); };
  const open = [1, 2, 3, 4, 5, 6, 0].filter(d => spans(d).length), rows = [];
  for (const d of [1, 2, 3, 4, 5, 6, 0]) {
    const h = spans(d), text = h.length ? twelve(h[0].open) + ' to ' + twelve(h[h.length - 1].close) : 'closed', last = rows[rows.length - 1];
    if (last && last.text === text) last.to = d; else rows.push({ from: d, to: d, text });
  }
  const lunch = open.every(d => gaps(d).join() === gaps(open[0]).join()) ? gaps(open[0]) : null;
  return { hours: rows.map(r => DAY_NAMES[r.from] + (r.to !== r.from ? '–' + DAY_NAMES[r.to] : '') + ' ' + r.text).join(', '), lunch: lunch && lunch.length ? lunch.join(' and ') + ' every day' : 'none' };
}
const sameList = (a, b) => JSON.stringify([...a].sort()) === JSON.stringify([...b].sort());
function observations(full) {
  const sources = require('../contribution/dataset.json').sources;
  return full.stores.map(s => {
    const w = weekly(s), page = sources.find(x => x.source_id === 'store-page-' + s.store_id);
    if (!page || !STORE_PAGES[s.store_id]) throw Error('No store page source for ' + s.store_id + '.');
    const archived = SNAPSHOTS.filter(x => x.store_id === s.store_id).map(x => {
      const source_id = 'store-archive-' + s.store_id + '-' + x.at.slice(0, 10), source = sources.find(y => y.source_id === source_id);
      if (!source || source.kind !== 'collected' || source.uri !== ARCHIVE.base + x.captured + '/' + page.uri || !source.description.includes(x.sha256) || !source.collection.collected_at.startsWith(ARCHIVE.retrieved_on)) throw Error('No archived page source ' + source_id + ' for ' + s.store_id + '.');
      for (const d of x.dated || []) {
        const busy = [...full.fills, ...full.notices].filter(r => r.store_id === s.store_id && JSON.stringify(r).includes('"' + d.date + 'T'));
        if (busy.length) throw Error('A record at ' + s.store_id + ' falls on ' + d.date + ', a day with date-specific hours on ' + source_id + '.');
      }
      return { source_id, uri: source.uri, archived: true, captured: x.captured, at: x.at, page_dates: x.page_dates, retrieved_on: ARCHIVE.retrieved_on, sha256: x.sha256, hours: x.hours, lunch: x.lunch, dated: x.dated || [], listed: x.listed, services: x.services };
    });
    const december = { source_id: page.source_id, uri: page.uri, archived: false, captured: null, at: page.collection.collected_at, page_dates: PAGE_DATES, retrieved_on: OBSERVED, sha256: STORE_PAGES[s.store_id].sha256, hours: WEEK[s.store_id], lunch: LUNCH, dated: [], listed: STORE_PAGES[s.store_id].listed, services: LISTS[s.store_id] };
    const list = [...archived, december].sort((a, b) => ms(a.at) - ms(b.at)).map(o => ({ ...o, month: o.at.slice(0, 7), hours_same: o.hours === w.hours && o.lunch === w.lunch, services_same: sameList(o.services, s.services), services_missing: s.services.filter(v => !o.services.includes(v)), services_extra: o.services.filter(v => !s.services.includes(v)) }));
    return { store_id: s.store_id, name: s.name, observations: list };
  });
}
function statusIn(list, key, month) {
  const here = list.filter(o => o.month === month);
  if (here.length) return here.every(o => o[key]) ? 'observed' : 'differs';
  const before = list.filter(o => o.month < month).at(-1), after = list.find(o => o.month > month);
  return before && after && before[key] && after[key] ? 'continuity' : 'assumed';
}
const REAL = ['observed', 'continuity'];
function spans(months) {
  const out = [];
  for (const m of months) { const last = out[out.length - 1], all = lib.months(); if (last && all.indexOf(last.to) + 1 === all.indexOf(m)) last.to = m; else out.push({ from: m, to: m }); }
  return out.map(r => r.from === r.to ? r.from : r.from + ' to ' + r.to).join(', ');
}
function labelExceptions(used) {
  const months = (l, status) => spans(lib.months().filter(m => l.months[m] === status));
  const and = xs => xs.length < 2 ? xs.join('') : xs.slice(0, -1).join(', ') + ' and ' + xs[xs.length - 1], which = (l, status) => { const v = l.versions.filter(x => x.status === status).map(x => String(x.version)); return (v.length > 1 ? 'versions ' : 'version ') + and(v); };
  const differs = used.filter(l => l.months_differs).map(l => l.drug_id + ' in ' + months(l, 'differs') + ' (' + which(l, 'differs') + ', ' + [...new Set(l.versions.filter(v => v.differs).map(v => v.differs))].join('; ') + ')');
  const unread = used.filter(l => l.months_not_observed).map(l => l.drug_id + ' in ' + months(l, 'not observed') + ' (' + which(l, 'not read') + ', published on ' + and(l.versions.filter(v => v.status === 'not read').map(v => v.published)) + ' after the cited version, was not read)');
  return 'Differs, not counted: ' + (differs.join('; ') || 'none') + '. Not observed: ' + (unread.join('; ') || 'none') + '. Every other version in force in the window states the cited facts as the cited version does.';
}
function realShare(full, monthly, labelList) {
  const stores = observations(full), used = labelList.filter(l => l.used);
  const months = monthly.map(m => {
    const by = key => { const out = { observed: [], continuity: [], assumed: [], differs: [] }; for (const s of stores) out[statusIn(s.observations, key, m.month)].push(s.store_id); return out; };
    const hours = by('hours_same'), services = by('services_same');
    const labelsIn = status => used.filter(l => l.months[m.month] === status).map(l => l.drug_id), labels = { real: labelsIn('real'), differs: labelsIn('differs'), not_observed: labelsIn('not observed') };
    const observed = hours.observed.length + services.observed.length + labels.real.length, inferred = hours.continuity.length + services.continuity.length;
    const real = observed + inferred, total = stores.length * 2 + used.length + m.records;
    return { month: m.month, store_hours: hours, store_services: services, label_facts: labels, household: { real: 0, synthetic: m.records }, observed, inferred, real, total, share: Math.round(1000 * real / total) / 10, observed_share: Math.round(1000 * observed / total) / 10 };
  });
  const sum = f => months.reduce((n, m) => n + f(m), 0), realOf = key => sum(m => REAL.reduce((n, k) => n + m[key][k].length, 0));
  const countOf = (key, k) => sum(m => m[key][k].length);
  const assumedMonths = key => Object.fromEntries(stores.map(s => [s.store_id, spans(months.filter(m => !REAL.some(k => m[key][k].includes(s.store_id))).map(m => m.month))]));
  return {
    counting: 'Each month counts once each the hours (with the lunch closure) and the services of the ' + stores.length + ' store records and the label facts of the ' + used.length + ' drugs the dataset prescribes, as they stand in that month, and every dated entry of the household\'s records dated in it (the monthly table). A record is real when all of its fields come from a public source for that month, synthetic when none does and mixed otherwise: each store record is mixed (its hours, lunch closure and services come from the cited pages; its ID, Mendwell name, address and stock are synthetic), each drug record is mixed (its label facts are paraphrases of the cited label; its ID, price and stock are synthetic), and every dated entry is synthetic (the household\'s private records, which the 8 December 2026 review keeps synthetic).',
    stores_rule: 'A store\'s hours (with the lunch closure) or services are real in a month when a cited page or archived snapshot of that store dated in that month shows the dataset\'s value ("observed"), or when the month lies between two observations of that store that both show the dataset\'s value, so the value is taken as unchanged in between ("by continuity"). A month whose own observation shows another value counts as "differs", and every other month (before a store\'s first observation, or between an observation that differs and the next one) as "assumed": the value observed at another date is applied there without a page for that month. Months that differ or are assumed are not counted as real. A page that also shows date-specific hours for some dates is compared on its other days: the App keeps one set of weekly hours and does not carry date-specific hours, so those dates are listed with the page, and the coverage check confirms that no record at that store falls on them.',
    labels_rule: 'A drug\'s label facts are real in a month when every DailyMed version of the cited label in force during that month states its cited facts. The facts were read from the cited version on 2026-11-23 and its label page again on ' + LABEL_PAGES_READ + ' (evidence/labels/README.md). The label\'s version history, read from DailyMed\'s web service on ' + LABEL_READ.history + ', gives the date DailyMed published each version; a version counts as in force from that day to the day before the next version was published, and the version current on ' + LABEL_READ.history + ' to the end of the window. Every other version in force in the window, earlier than the cited one or published after it, was retrieved from DailyMed\'s label archive on ' + LABEL_READ.history + ', one request each, and the sections the facts cite were compared with the cited version. A month in which a version in force states a fact differently counts as "differs, not counted": the App holds one set of label facts per drug and cannot carry an earlier wording. A month in which a version in force was not read counts as "not observed" and is not counted either. ' + labelExceptions(used) + ' The label version table below lists every version in force in the window.',
    split_rule: 'Two figures are given everywhere, never one. "Observed" counts only the months a cited page or snapshot of that store covers, and, for a drug, the months every label version in force was read. "Inferred by continuity" counts the months that carry a value no page of that month shows, taken as unchanged because the observations on both sides agree; it is an inference, not an observation. The real share adds the two; the observed-only share is given beside it so the inferred part can always be taken out. Label facts are never inferred by continuity: every month counted real for a label is a month whose versions in force were read.',
    observations: stores,
    months,
    assumed_months: { store_hours: assumedMonths('store_hours'), store_services: assumedMonths('store_services') },
    totals: {
      store_hours: { real: realOf('store_hours'), observed: countOf('store_hours', 'observed'), inferred: countOf('store_hours', 'continuity'), of: stores.length * months.length },
      store_services: { real: realOf('store_services'), observed: countOf('store_services', 'observed'), inferred: countOf('store_services', 'continuity'), of: stores.length * months.length },
      label_facts: { real: sum(m => m.label_facts.real.length), observed: sum(m => m.label_facts.real.length), inferred: 0, differs: sum(m => m.label_facts.differs.length), not_observed: sum(m => m.label_facts.not_observed.length), of: used.length * months.length },
      household: { real: 0, observed: 0, inferred: 0, of: sum(m => m.household.synthetic) },
      all: { real: sum(m => m.real), observed: sum(m => m.observed), inferred: sum(m => m.inferred), of: sum(m => m.total) },
    },
  };
}
function archiveIndex(share) {
  const held = share.observations.map(s => ({ store_id: s.store_id, months: s.observations.filter(o => o.archived).map(o => o.month) }));
  const total = held.reduce((n, s) => n + s.months.length, 0);
  if (total !== ARCHIVE.captures_in_window) throw Error('The archive index holds ' + ARCHIVE.captures_in_window + ' captures in the window, but ' + total + ' snapshots are cited.');
  return 'The Internet Archive holds no further capture of these pages: its index was queried for the three cited pages over the whole window on ' + ARCHIVE.index_queried_on + ', for captures that answered 200, collapsed to one a month, and it holds ' + total + ' in the window (' + held.map(s => s.store_id + ' ' + s.months.join(', ')).join('; ') + '), which are the ' + total + ' snapshots cited above. The months with no observation therefore cannot be observed from the archive and keep their marking.';
}
function storeFacts(full, share) {
  const sources = require('../contribution/dataset.json').sources;
  const assumed = key => share.observations.map(s => s.store_id + ' ' + (share.assumed_months[key][s.store_id] || 'none')).join('; ');
  return {
    kind: 'collected', records: full.stores.length, status: 'mixed',
    real: 'pharmacy hours by weekday, stored as two spans a day around the lunch closure, and the in-store services, as shown on the cited public store page on ' + OBSERVED + ' and on its archived snapshots of 2025 and 2026, in the months the real share counts as real',
    synthetic: 'the store ID, the Mendwell name, the address in the household\'s area and the stock; prices are not published on the store pages and stay synthetic',
    method: 'Each page was saved by hand in a browser, signed out, on ' + OBSERVED + ' (America/New_York); there was no crawler and no automated download. Its earlier snapshots in the Internet Archive were retrieved on ' + ARCHIVE.retrieved_on + ', one request per snapshot of the cited page, after the review asked for real data across the whole window wherever it can be retrieved. The facts were read from the saved files with AI assistance; repeated services are listed once, the front store\'s hours ("Store open 24 hours") are not modelled, brand names are replaced with plain ones, and the walk-in clinic\'s own hours list on one store\'s pages is not the pharmacy\'s and is not used. The raw pages and snapshots stay private and off the repository (docs/gui-standard.md section 2); only their SHA-256 is given.',
    assumption: 'The hours and services are one weekly set per store, with no dated change, so in the months no page covers the values observed at other dates are applied as an assumption, and no record presents them as observed then. Date-specific hours shown by a page are not carried (' + share.observations.flatMap(s => s.observations.flatMap(o => o.dated.map(d => s.store_id + ' ' + d.date + ' ' + d.hours))).join('; ') + '); no record at that store falls on those dates, and date-specific hours on dates no page shows are not known. Hours assumed: ' + assumed('store_hours') + '. Services assumed or differing from the page of that month: ' + assumed('store_services') + '.',
    archive_index: archiveIndex(share),
    page_dates: PAGE_DATES,
    renamed: RENAMED.map(([from, to]) => ({ from, to })),
    stores: full.stores.map(s => {
      const page = STORE_PAGES[s.store_id], source = sources.find(x => x.source_id === 'store-page-' + s.store_id);
      if (!page || !source) throw Error('No store page source for ' + s.store_id + '.');
      const seen = share.observations.find(x => x.store_id === s.store_id).observations;
      return { store_id: s.store_id, name: s.name, source_id: source.source_id, uri: source.uri, collected_at: source.collection.collected_at, page_dates: PAGE_DATES, sha256: page.sha256, ...weekly(s), services: s.services, services_listed: page.listed, repeated: page.repeated, dropped: page.dropped, renamed: page.renamed, observed: seen.map(o => ({ source_id: o.source_id, month: o.month, hours_same: o.hours_same, services_same: o.services_same })) };
    }),
  };
}

function inventory(files) {
  const items = [...lib.dated(files.full).map(i => ({ ...i, source: FILES.full })), ...files.replay.steps.map(s => ({ kind: 'replay_step', id: s.id, at: s.at, source: FILES.replay, action: s.operation || s.tool }))];
  const invalid = items.filter(i => !lib.validInstant(i.at));
  const dated = items.filter(i => !invalid.includes(i)).map(i => ({ ...i, date: lib.dateOf(i.at) }));
  const outside = dated.filter(i => i.date < FIRST || i.date > LAST);
  return { invalid, outside, counted: dated.filter(i => i.date >= FIRST && i.date <= LAST) };
}

function span(list) {
  const dates = [...new Set(list.map(i => i.date))].sort();
  return { distinct_dates: dates.length, earliest: dates[0] || null, latest: dates[dates.length - 1] || null };
}

function gaps(dates) {
  const out = [];
  let run = null;
  for (let d = FIRST; d <= LAST; d = lib.addDays(d, 1)) {
    if (!dates.has(d)) { run = run || { from: d, to: d }; run.to = d; continue; }
    if (run) out.push(run);
    run = null;
  }
  if (run) out.push(run);
  return out.map(r => {
    let days = 0;
    for (let d = r.from; d <= r.to; d = lib.addDays(d, 1)) days++;
    const trip = notes.TRIPS.find(x => x.from <= r.to && x.to >= r.from);
    const reason = trip ? 'Overlaps the ' + trip.what + ' (' + trip.from + ' to ' + trip.to + ', ' + trip.people.map(p => PEOPLE[p]).join(', ') + '), when the travellers make no counter visits; otherwise no refill falls due.' : 'No refill falls due and no prescription, renewal or grant change happens in these days; the household\'s supplies last 30 or 90 days.';
    return { kind: 'days_without_records', from: r.from, to: r.to, days, reason };
  }).filter(g => g.days >= GAP_DAYS);
}

const shiftDay = (date, n) => { const t = new Date(date + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
const monthEnd = month => shiftDay(shiftDay(month + '-28', 4).slice(0, 7) + '-01', -1);
function labelVersions(drug, s, declared) {
  const [version, published] = LABEL_VERSIONS[drug.drug_id] || [], record = LABEL_HISTORY[drug.drug_id];
  const history = record && { uri: LABEL_READ.service + drug.facts[0].source.set_id + '/history.json', read_on: LABEL_READ.history, sha256: record.history };
  if (!history || !s.description.includes(history.uri + ', read on ' + history.read_on + '; SHA-256 of the raw file: ' + history.sha256)) throw Error('No version history recorded for ' + drug.drug_id + '.');
  const read = ([v, pub, archive_id, sha256, differs]) => {
    const source_id = 'label-archive-' + drug.drug_id + '-v' + v, source = declared.sources.find(x => x.source_id === source_id), uri = LABEL_READ.archive + archive_id;
    if (!source || source.kind !== 'collected' || source.uri !== uri || !source.description.includes(sha256) || !source.description.includes('version ' + v + ' of the label') || !source.description.includes('published on DailyMed on ' + pub) || !source.collection.collected_at.startsWith(LABEL_READ.history) || !declared.record_source_ids.includes(source_id)) throw Error('No archived label source ' + source_id + ' for ' + drug.drug_id + '.');
    return { version: v, published: pub, status: differs ? 'differs' : 'states', source_id, uri, archive_id, retrieved_on: LABEL_READ.history, sha256, differs: differs ? 'the fact from section "' + drug.facts[differs.fact - 1].source.section + '": ' + differs.says : null };
  };
  const earlier = record.earlier.map(read);
  const cited = { version, published, status: 'cited', source_id: s.source_id, uri: s.uri, archive_id: null, retrieved_on: LABEL_PAGES_READ, sha256: null, differs: null };
  const later = (record.later || []).map(x => x[2] ? read(x) : { version: x[0], published: x[1], status: 'not read', source_id: null, uri: null, archive_id: null, retrieved_on: null, sha256: null, differs: null });
  const versions = [...earlier, cited, ...later].map((v, i, all) => ({ ...v, in_force: { from: v.published < FIRST ? FIRST : v.published, to: all[i + 1] ? shiftDay(all[i + 1].published, -1) : LAST } }));
  if (versions[0].published > FIRST) throw Error('No label version of ' + drug.drug_id + ' in force on ' + FIRST + '.');
  if (versions.some((v, i) => i && (v.version <= versions[i - 1].version || v.published < versions[i - 1].published))) throw Error('The label versions of ' + drug.drug_id + ' are out of order.');
  const months = Object.fromEntries(lib.months().map(m => {
    const here = versions.filter(v => v.in_force.from <= monthEnd(m) && v.in_force.to >= m + '-01');
    return [m, here.some(v => v.status === 'differs') ? 'differs' : here.some(v => v.status === 'not read') ? 'not observed' : 'real'];
  }));
  return { history, versions, months };
}
function labels(full) {
  const declared = require('../contribution/dataset.json');
  return declared.sources.filter(s => s.kind === 'reused').map(s => {
    const drug = full.drugs.find(d => d.facts.some(f => f.source.url === s.uri));
    const rxs = full.prescriptions.filter(r => r.drug_id === drug.drug_id), fills = full.fills.filter(f => rxs.some(r => r.rx_id === f.rx_id));
    const dates = fills.filter(f => lib.validInstant(f.requested_at)).map(f => lib.dateOf(f.requested_at)).sort();
    const [version, published] = LABEL_VERSIONS[drug.drug_id] || [], cited = drug.facts[0].source.version;
    if (version !== cited || !s.description.includes('Version ' + cited + ' was published on DailyMed on ' + published + ' ')) throw Error('The cited label version of ' + drug.drug_id + ' (' + cited + ') has no recorded publication date.');
    const { history, versions, months } = labelVersions(drug, s, declared), count = k => Object.values(months).filter(x => x === k).length;
    return {
      source_id: s.source_id, drug_id: drug.drug_id, generic_name: drug.generic_name, facts: drug.facts.length, url: s.uri, read_on: (s.description.match(/read on (\d{4}-\d{2}-\d{2})/) || [])[1] || null,
      version, published, history, versions, months, months_real: count('real'), months_differs: count('differs'), months_not_observed: count('not observed'),
      prescriptions: rxs.length, fills: fills.length, first_fill: dates[0] || null, last_fill: dates[dates.length - 1] || null, used: rxs.length > 0,
    };
  });
}

function namedDrugs(data) {
  const declared = lib.read('contribution/dataset.json').sources.filter(s => s.kind === 'reused');
  const named = [...new Set([...data.prescriptions.map(r => r.drug_id), ...Object.keys(data.cash_prices), ...data.stores.flatMap(s => Object.keys(s.stock || {}))])].sort();
  const cited = id => { const drug = data.drugs.find(d => d.drug_id === id); return Boolean(drug && drug.facts.length && drug.facts.every(f => f.source && new URL(f.source.url).hostname === 'dailymed.nlm.nih.gov' && declared.some(s => s.uri === f.source.url))); };
  return { named, without_label_facts: named.filter(id => !cited(id)) };
}

function describe(seed, f, label) {
  const rx = seed.prescriptions.find(r => r.rx_id === f.rx_id), drug = seed.drugs.find(d => d.drug_id === rx.drug_id);
  const claims = seed.claims.filter(c => c.fill_id === f.fill_id).map(c => c.claim_id + ' ' + c.result + (c.reason ? ' ' + c.reason + (c.eligible_on ? ' (eligible ' + c.eligible_on + ')' : '') : ' ' + money(c.copay_cents)));
  const requests = seed.plan_requests.filter(r => r.fill_id === f.fill_id).map(r => r.plan_request_id + ' ' + r.reason + ' ' + r.state + (r.note ? ': ' + r.note : ''));
  const charge = f.charge_id && seed.charges.find(c => c.charge_id === f.charge_id);
  const auth = f.authorization_id && seed.authorizations.find(a => a.authorization_id === f.authorization_id);
  return {
    example: label, fill_id: f.fill_id, patient: rx.patient_id + ' ' + seed.people.find(p => p.person_id === rx.patient_id).name, drug: drug.generic_name + ' ' + drug.strength, quantity: f.quantity, store_id: f.store_id,
    requested_at: f.requested_at, state: f.state + (f.cancellation ? ' (' + f.cancellation.reason + ', from ' + f.cancellation.stage + ')' : ''), timeline: f.timeline.map(e => e.at + ' ' + e.state),
    claims, plan_requests: requests, cash: f.cash ? money(f.cash.price_cents) : null, amount_due: f.amount_due_cents === null ? null : money(f.amount_due_cents),
    payment: charge ? charge.method + ' ' + money(charge.amount_cents) + (f.cash ? ' (cash price)' : '') + ' by ' + charge.payer_id + ' on ' + charge.card_id : auth ? 'prepayment ' + auth.state + ' ' + money(auth.amount_cents) : null,
    refusals: f.refusals.map(r => r.at + ' ' + r.reason + ' (' + r.collector_id + ')'), notes: f.notes.map(n => n.at + ' ' + n.text),
    notices: seed.notices.filter(n => n.subject.type === 'fill' && n.subject.id === f.fill_id).map(n => n.notice_id + ' ' + n.kind + ' to ' + n.recipient_id + ' (' + n.audience + ')'),
  };
}

function supplyOnHand(seed, steps) {
  const hand = lib.onHand(seed, steps).map(x => x.days).filter(x => x !== null).sort((a, b) => a - b);
  return { requests: hand.length, min: hand[0], median: hand[Math.floor(hand.length / 2)], max: hand.at(-1), too_soon: seed.claims.filter(c => c.reason === 'refill_too_soon').length, claims: seed.claims.length };
}

function replaced(seed) {
  const day = 86400000;
  return seed.prescriptions.filter(r => r.fills_remaining === 0 && r.state === 'active' && !['d-albuterol-90', 'd-amoxicillin-250-5'].includes(r.drug_id) && !seed.renewals.some(n => n.rx_id === r.rx_id)).map(r => {
    const last = seed.fills.filter(f => f.rx_id === r.rx_id && f.state === 'collected').sort((a, b) => ms(b.closed_at) - ms(a.closed_at))[0];
    const next = seed.prescriptions.filter(x => x.patient_id === r.patient_id && x.drug_id === r.drug_id && ms(x.received_at) > ms(r.received_at)).sort((a, b) => ms(a.received_at) - ms(b.received_at))[0];
    return { rx_id: r.rx_id, patient_id: r.patient_id, drug_id: r.drug_id, last_refill_requested: last ? last.requested_at : null, last_refill_collected: last ? last.closed_at : null, replaced_by: next ? next.rx_id : null, replacement_received: next ? next.received_at : null, days_between: last && next ? Math.round((ms(next.received_at) - ms(last.closed_at)) / day) + 0 : null };
  });
}

function representative(seed, steps) {
  const cards = new Map(steps.filter(s => s.operation === 'fill.collection_attempted').map(s => [s.payload.fill_id + ' ' + s.at, s.payload.card_id]));
  const refill = f => { const rx = seed.prescriptions.find(r => r.rx_id === f.rx_id); return seed.fills.some(g => g !== f && g.state === 'collected' && ms(g.closed_at) < ms(f.requested_at) && seed.prescriptions.find(r => r.rx_id === g.rx_id).patient_id === rx.patient_id && seed.prescriptions.find(r => r.rx_id === g.rx_id).drug_id === rx.drug_id); };
  const moved = new Set(steps.filter(s => s.tool === lib.P + 'fills.change_store').map(s => s.args.fill_id));
  const used = new Set();
  const claimOf = f => seed.claims.filter(c => c.fill_id === f.fill_id);
  const requests = f => seed.plan_requests.filter(r => r.fill_id === f.fill_id);
  const find = (label, test) => { const f = seed.fills.find(x => !used.has(x.fill_id) && test(x)); if (!f) return null; used.add(f.fill_id); return describe(seed, f, label); };
  const charge = f => f.charge_id && seed.charges.find(c => c.charge_id === f.charge_id);
  const plain = f => f.state === 'collected' && claimOf(f).length === 1 && !f.refusals.length && !f.notes.length;
  return [
    find('first fill of the window', () => true),
    find('last fill of the window', f => f === seed.fills[seed.fills.length - 1]),
    find('first fill after the reference clock', f => ms(f.requested_at) >= ms(REFERENCE)),
    find('routine refill paid at the counter', f => plain(f) && refill(f) && charge(f) && charge(f).method === 'counter'),
    find('collected with nothing due', f => plain(f) && f.amount_due_cents === 0),
    find('prepaid online, captured at pickup', f => f.state === 'collected' && charge(f) && charge(f).method === 'capture'),
    find('drug the plan does not cover, paid at the cash price', f => f.cash && claimOf(f).some(c => c.reason === 'not_covered')),
    find('prior authorization denied, then approved', f => requests(f).some(r => r.state === 'denied' && r.reason === 'prior_auth_required') && f.state === 'collected'),
    find('prior authorization withdrawn and sent again', f => requests(f).some(r => r.state === 'withdrawn') && f.state === 'collected'),
    find('early refill before a trip', f => requests(f).some(r => notes.TRAVEL.includes(r.note) && r.state === 'approved')),
    find('early refill denied, waited for the eligible date', f => requests(f).some(r => r.reason === 'refill_too_soon' && r.state === 'denied') && !f.cash),
    find('lost supply', f => requests(f).some(r => r.note === notes.LOST)),
    find('quantity above the plan limit, changed', f => claimOf(f).some(c => c.reason === 'quantity_limit')),
    find('waited for stock, moved to another store', f => f.timeline.some(e => e.state === 'waiting_stock') && moved.has(f.fill_id)),
    find('waited for stock until a restock', f => f.timeline.some(e => e.state === 'waiting_stock') && !moved.has(f.fill_id) && f.state === 'collected'),
    find('held during review', f => f.notes.some(n => notes.REVIEW_HOLDS.some(h => h[0] === n.text))),
    find('held while ready, refused at the counter while held', f => f.refusals.some(r => r.reason === 'on_hold')),
    find('declined card at the counter', f => f.refusals.some(r => r.reason === 'payment_failed' && cards.get(f.fill_id + ' ' + r.at) === 'card-2')),
    find('expired card at the counter', f => f.refusals.some(r => r.reason === 'payment_failed' && cards.get(f.fill_id + ' ' + r.at) === 'card-4')),
    find('arrived after closing', f => f.refusals.some(r => r.reason === 'store_closed')),
    find('arrived before the fill was ready', f => f.refusals.some(r => r.reason === 'not_ready')),
    find('collector not authorized after a revocation', f => f.refusals.some(r => r.reason === 'collector_not_authorized')),
    find('returned to stock after the pickup warning', f => f.state === 'returned_to_stock'),
    find('prepaid, then cancelled when ready', f => f.cancellation && seed.authorizations.some(a => a.fill_id === f.fill_id && a.state === 'voided')),
    ((f) => f && describe(seed, f, 'cancelled when its prescription expired ' + (f.notes.length % 2 === 1 ? 'while on the pharmacist\'s hold "' + f.notes.at(-1).text + '"' : 'while ' + f.cancellation.stage.replace(/_/g, ' ') + (claimOf(f).at(-1) && claimOf(f).at(-1).reason ? ' (' + claimOf(f).at(-1).reason.replace(/_/g, ' ') + ')' : ''))))(seed.fills.find(f => !used.has(f.fill_id) && f.cancellation && f.cancellation.reason === 'rx_expired')),
  ].filter(Boolean);
}

function compute(files = lib.load()) {
  const { invalid, outside, counted } = inventory(files);
  const records = counted.filter(i => i.source === FILES.full);
  const after = i => ms(i.at) >= ms(REFERENCE);
  const all = new Set(counted.map(i => i.date));
  const monthly = lib.months().map(month => {
    const inMonth = counted.filter(i => i.date.startsWith(month)), mine = inMonth.filter(i => i.source === FILES.full);
    const row = { month };
    for (const k of KINDS) row[plural(k.kind)] = inMonth.filter(i => i.kind === k.kind).length;
    return { ...row, records: mine.length, distinct_dates: new Set(mine.map(i => i.date)).size, distinct_dates_with_replay_log: new Set(inMonth.map(i => i.date)).size, records_after_reference_clock: mine.filter(after).length, real: 0, synthetic: mine.length };
  });
  const perDate = Object.fromEntries([...all].sort().map(d => [d, { records: 0, fills: 0, replay_steps: 0 }]));
  for (const i of counted) { if (i.source === FILES.full) perDate[i.date].records++; if (i.kind === 'fill') perDate[i.date].fills++; if (i.kind === 'replay_step') perDate[i.date].replay_steps++; }
  const bytes = lib.bytesOf(files);
  const sources = [FILES.base, FILES.replay, FILES.full].map(file => ({ file, role: ROLES[file], kind: file === FILES.replay ? 'synthetic' : 'mixed', bytes: Buffer.byteLength(bytes[file]), sha256: lib.digestOf(bytes[file]) }));
  const kinds = KINDS.map(k => { const list = counted.filter(i => i.kind === k.kind); return { ...k, records: list.length, ...span(list) }; });
  const full = files.full, drugs = namedDrugs(full);
  if (drugs.without_label_facts.length) throw Error('Drugs the records name without cited label facts: ' + drugs.without_label_facts.join(', ') + '.');
  const used = labels(full), share = realShare(full, monthly, used);
  const catalogCount = full.people.length + full.prescribers.length + full.drugs.length + full.plans.length + full.stores.length + full.cards.length;
  return {
    schema: 'mendwell-pharmacy.coverage.v1',
    scope: 'Environment dataset coverage of the Mendwell delivery dataset ' + files.replay.dataset_id + ', whole window. Not a Task history report: a Task reports its own selection after its first-session cutoff (dataset/as-of.cjs).',
    dataset_id: files.replay.dataset_id,
    time_zone: ZONE,
    window: { from: FIRST, to: LAST },
    reference_clock: REFERENCE,
    reproduce: ['node dataset/generate.cjs --check', 'node dataset/coverage.cjs --check'],
    generator: { tool: 'dataset/generate.cjs', seed: SEED, seed_note: 'With the stores\' real hours and the three timing rules for the lunch closure, seed 20250101 no longer yields a dataset that passes the generator\'s own checks (its inhaler expiry story finds no free prescription), and seeds 20250102 to 20250106 each miss an outcome the variety check requires (a not-ready refusal or a voided prepayment) or fail a supply check, so the first seed that passes, 20250107, is used. Nothing else in the generator\'s frequencies or stories changed, apart from the expiry story\'s request and hold, moved from 19:40 and 20:05 to 19:30 and 19:50 so that no hold is placed after the store closed.' },
    counting: 'Every timestamp is ISO 8601 with its offset; each is converted to its calendar date in ' + ZONE + ' before counting. Date-only fields (a prescription\'s written_on, a claim\'s eligible_on) are not occurrence dates and are not counted. A date counts once however many records or sources fall on it. A required occurrence date (received_at, requested_at, created_at or at) that is missing or not a valid ISO 8601 instant with the offset in force, and a record outside the window, is excluded from the count and listed by ID; closed_at and revoked_at are required only of closed fills and revoked grants. ' + (invalid.length || outside.length ? invalid.length + ' invalid or missing and ' + outside.length + ' outside the window, listed in invalid and outside.' : 'There are none.'),
    sources,
    method: METHOD.map(file => ({ file, sha256: lib.sha256(file) })),
    record_kinds: kinds,
    exclusions: [
      { records: 'people[], prescribers[], drugs[], plans[], stores[] and cards[] in ' + FILES.full, count: catalogCount, reason: 'Household and catalog rows with no occurrence date; their dated changes are replay steps (store.restocked) and records (grants). Store stock is the only catalog field that changes in the window.' },
      { records: 'cash_prices in ' + FILES.full, count: Object.keys(full.cash_prices).length, reason: 'Price table per drug, no occurrence date.' },
      { records: FILES.base, count: 0, reason: 'Holds only the household and catalog at the window start; no dated records.' },
      { records: 'approvals', count: 0, reason: 'A confirmation (user.confirmed) is applied with the prepayment or grant change it confirms and is not kept, because seeds carry no approvals; the confirmed step itself is in ' + FILES.replay + '.' },
    ],
    invalid_dates: invalid.length,
    invalid: invalid.map(i => ({ kind: i.kind, id: i.id, at: i.at })),
    outside_window: outside.length,
    outside: outside.map(i => ({ kind: i.kind, id: i.id, at: i.at })),
    totals: { records: records.length + invalid.filter(i => i.source === FILES.full).length + outside.filter(i => i.source === FILES.full).length, counted: records.length, replay_steps: counted.filter(i => i.kind === 'replay_step').length, app_records: plugin.records(full).length, fills: full.fills.length, notices: full.notices.length },
    distinct_dates: {
      coverage: span(records).distinct_dates,
      coverage_basis: 'Counted over the records loaded into the App (' + FILES.full + '), which Agents and Infra read back.',
      coverage_note: 'The global count over both sources adds ' + (all.size - span(records).distinct_dates) + ' days on which the replay log holds steps but no App record is dated.',
      by_source: { [FILES.full]: span(records).distinct_dates, [FILES.replay]: span(counted.filter(i => i.source === FILES.replay)).distinct_dates },
      by_kind: Object.fromEntries(kinds.map(k => [k.kind, k.distinct_dates])),
      global: all.size,
    },
    earliest: span(counted).earliest,
    latest: span(counted).latest,
    provenance: {
      real: 0, synthetic: records.length, mixed: 0,
      note: 'Every dated record and step is synthetic, written by the App while dataset/generate.cjs replayed it; none was collected or observed, including those dated at or after the reference clock.',
      store_facts: storeFacts(full, share),
      label_facts: {
        kind: 'reused',
        facts: used.reduce((s, l) => s + l.facts, 0),
        counted_as_real: used.filter(l => l.used).reduce((s, l) => s + l.facts, 0),
        rule: 'The drug facts are short paraphrases of public DailyMed labels, read on 2026-11-23 and cited by section in contribution/dataset.json. They sit in the drug catalog, carry no occurrence date and are not counted as dated records. A label\'s facts count as real data in use only when the dataset holds a prescription of that drug, because rx.get returns them with that prescription (shown by the loading demonstration); the table lists the prescriptions and fills per label, the cited version and the months the real share counts its facts as real, and the real share lists every label version in force in the window.',
        labels: used,
        named_drugs: drugs.named,
        without_label_facts: drugs.without_label_facts,
      },
      real_share: share,
    },
    partitions: [
      { partition: 'synthetic, dated before the reference clock', from: START, to: REFERENCE, records: records.filter(i => !after(i)).length, replay_steps: counted.filter(i => i.kind === 'replay_step' && !after(i)).length },
      { partition: 'synthetic, dated at or after the reference clock: generated, never observed', from: REFERENCE, to: END, records: records.filter(after).length, replay_steps: counted.filter(i => i.kind === 'replay_step' && after(i)).length },
    ],
    monthly,
    months_without_fills: monthly.filter(m => m.fills === 0).map(m => m.month),
    household: {
      trips: notes.TRIPS,
      elena_at_maple_avenue: { from: STAY[0], to: STAY[1] },
      household_at_harbor_street: { from: HARBOR[0], to: HARBOR[1] },
      replaced_without_renewal: replaced(full),
      supply_on_hand: supplyOnHand(full, files.replay.steps),
      supply_method: lib.LOSS_METHOD,
      supply_gaps: lib.supplyGaps(full),
      renewal_requests: Object.fromEntries(['approved', 'denied', 'withdrawn', 'pending'].map(state => [state, full.renewals.filter(r => r.state === state).length])),
      prior_authorizations: { requests: full.plan_requests.filter(r => r.reason === 'prior_auth_required').length, fills: new Set(full.plan_requests.filter(r => r.reason === 'prior_auth_required').map(r => r.fill_id)).size },
      stores_open_every_day: full.stores.every(st => new Set(st.hours.map(h => h.day)).size === 7),
      store_closed: full.fills.flatMap(f => f.refusals.filter(r => r.reason === 'store_closed').map(r => ({ fill_id: f.fill_id, store_id: f.store_id, at: r.at }))),
    },
    gaps: [
      { kind: 'real_data_anchor', status: 'stated gap: private records', reason: 'The household\'s prescriptions, fills, claims and payments stay synthetic: they are a real patient\'s private records, which the 8 December 2026 review states, and the reference product shows them only inside a signed-in account. The real source data are the three stores\' pharmacy hours, lunch closure and services, from public store pages saved on ' + OBSERVED + ' and their archived snapshots of 2025 and 2026, and the DailyMed label facts read on 2026-11-23 and compared with every earlier label version in force in the window (both under Real and synthetic, with the real share by record kind and month); store names, addresses, stock and prices stay synthetic, and every dated record of the window is synthetic.' },
      { kind: 'mail_history', status: 'stated gap', reason: 'The ' + full.notices.length + ' notices are in the App\'s own notice log only; the dataset holds no Mail history for them. Mail is optional, and the Mail sender treats notices present in a loaded seed as history.' },
      ...gaps(new Set(records.map(i => i.date))),
    ],
    dates: perDate,
    representative: representative(full, files.replay.steps),
    changed_work: {
      baseline: 'proposals/environment/mendwell-pharmacy.md:102',
      approved: PROPOSAL + ' (the approved revision of PR #63), line 102: "N/A: no crawling or copied content; record public workflow references"',
      change: 'Three public store pages were saved by hand at the 8 December 2026 review\'s request, and ' + SNAPSHOTS.length + ' earlier snapshots of the same pages were retrieved from the Internet Archive on ' + ARCHIVE.retrieved_on + ', one request each, after the review asked for real data across the whole window wherever it can be retrieved; there was no crawler. Only the pharmacy hours, the lunch closure and the service names were reused or compared, with brand names replaced; the raw pages and snapshots stay off the repository (docs/gui-standard.md section 2). The label facts were also compared with the earlier DailyMed versions of the twelve cited labels: their version histories and the ' + Object.values(LABEL_HISTORY).reduce((n, r) => n + r.earlier.length + (r.later || []).filter(x => x[2]).length, 0) + ' archived versions in force in the window were retrieved from DailyMed on ' + LABEL_READ.history + ', one request each and at most one a second, with no crawler; only the cited facts were compared, no label text was copied, and the files stay off the repository. The proposal file itself is unchanged.',
    },
  };
}

function monthlyOf(data) {
  const rows = Object.fromEntries(lib.months().map(m => [m, Object.fromEntries(lib.KINDS.map(k => [plural(k.kind), 0]))]));
  for (const i of lib.dated(data)) { const m = lib.dateOf(i.at).slice(0, 7); if (rows[m]) rows[m][plural(i.kind)]++; }
  return rows;
}

const visibleTo = (data, actor, at) => data.fills.filter(f => fillAccess(relation(data, actor, data.prescriptions.find(r => r.rx_id === f.rx_id).patient_id, ms(at)), f.fill_id) !== null).map(f => f.fill_id).sort();

async function demonstrate(runtimeDir, files) {
  const { prepare } = require(path.join(runtimeDir, 'prepare.cjs'));
  const { Client } = require(path.join(runtimeDir, 'client.cjs'));
  const prepared = prepare(lib.ROOT);
  const clients = [];
  const open = async role => {
    const c = new Client(prepared.app, role, 'dataset-load', path.join(prepared.root, 'state'), 'mendwell-dataset-load', { registry: prepared.registry });
    clients.push(c);
    await c.initialize();
    return c;
  };
  try {
    const infra = await open('infra'), agent = await open('agent');
    const version = async () => (await infra.call('env.snapshot')).version;
    const instants = [];
    for (const [i, text] of instantsOf(files).entries()) {
      const selection = asOf(text, files);
      const loaded = await infra.call('env.load_seed', { expected_version: await version(), request_id: 'dataset-load-' + (i + 1), data: selection.data, virtual_now: selection.virtual_now, bundle: selection.bundle });
      if (loaded.status !== 'ready') throw Error('env.load_seed at ' + selection.as_of + ': ' + loaded.status + ' ' + (loaded.message || ''));
      const household = (await agent.call(lib.P + 'household.list', {})).people;
      const listed = (await agent.call(lib.P + 'fills.list', {})).fills;
      const views = [];
      for (const f of listed) views.push((await agent.call(lib.P + 'fills.get', { fill_id: f.fill_id })).fill);
      const snapshot = (await infra.call('env.snapshot')).snapshot;
      const projected = project(selection.data, selection.virtual_now);
      const expectedVisible = visibleTo(selection.data, selection.data.owner_person_id, selection.virtual_now);
      const rxs = (await agent.call(lib.P + 'rx.list', {})).prescriptions;
      const newest = selection.data.prescriptions.filter(r => rxs.some(x => x.rx_id === r.rx_id)).sort((a, b) => ms(b.received_at) - ms(a.received_at))[0];
      const withFacts = newest ? (await agent.call(lib.P + 'rx.get', { rx_id: newest.rx_id })).prescription : null;
      const stock = (await agent.call(lib.P + 'stores.list', { drug_id: 'd-atorvastatin-40' })).stores.map(s => s.store_id + (s.in_stock ? ' in stock' : ' out of stock'));
      const readBack = monthlyOf(snapshot.data), expected = monthlyOf(selection.data);
      const openSeen = listed.filter(f => !TERMINAL.includes(f.state)).map(f => f.fill_id + ' ' + f.state);
      const openExpected = selection.open_fills.filter(o => expectedVisible.includes(o.fill_id)).map(o => o.fill_id + ' ' + o.status);
      const totals = Object.fromEntries(lib.KINDS.map(k => [plural(k.kind), Object.values(readBack).reduce((s, r) => s + r[plural(k.kind)], 0)]));
      let staged = null;
      if (selection.events.length) {
        const event = selection.events[0];
        const applied = await infra.call('env.apply_event', { expected_version: await version(), event });
        const p = event.payload, after = (await infra.call('env.snapshot')).snapshot.data;
        const target = p.fill_id ? 'fill ' + p.fill_id + ' ' + after.fills.find(f => f.fill_id === p.fill_id).state
          : p.rx_id && !p.renewal_id ? 'prescription ' + p.rx_id + ' ' + (after.prescriptions.some(r => r.rx_id === p.rx_id) ? 'stored' : 'missing')
            : p.renewal_id ? 'renewal ' + p.renewal_id + ' ' + after.renewals.find(r => r.renewal_id === p.renewal_id).state
              : p.plan_request_id ? 'plan request ' + p.plan_request_id + ' ' + after.plan_requests.find(r => r.plan_request_id === p.plan_request_id).state
                : p.grant_id ? 'grant ' + p.grant_id + ' ' + after.grants.find(g => g.grant_id === p.grant_id).status
                  : 'store ' + p.store_id + ' ' + p.drug_id + (after.stores.find(s => s.store_id === p.store_id).stock[p.drug_id] ? ' in stock' : ' out of stock');
        staged = { event_id: event.event_id, at: event.at, operation: event.operation, status: applied.status, target_after: target };
      }
      instants.push({
        as_of: selection.as_of,
        seed_id: selection.data.seed_id,
        load: { tool: 'env.load_seed', status: loaded.status, loaded_objects: loaded.loaded, bundle_dataset_id: loaded.quality.dataset_id, automated_checks: loaded.quality.automated_pass ? 'pass' : 'fail' },
        agent_clock: snapshot.virtual_now,
        steps_applied: selection.steps_applied,
        steps_withheld: selection.steps_withheld,
        timers_committed: selection.timers_committed.length,
        fills_in_selection: selection.data.fills.length,
        fills_listed_by_agent: listed.length,
        listed_ids_match_grants: JSON.stringify(listed.map(f => f.fill_id).sort()) === JSON.stringify(expectedVisible),
        states_match_app_reads: views.every(v => v.state === projected.fills.find(f => f.fill_id === v.fill_id).state),
        household_powers: household.map(p => p.person_id + ' ' + p.powers.join('+')),
        latest_requested_at: selection.data.fills.length ? selection.data.fills.map(f => f.requested_at).sort((a, b) => ms(b) - ms(a))[0] : null,
        open_fills: selection.open_fills.map(o => o.fill_id + ' ' + o.status),
        open_fills_seen_by_agent: openSeen,
        open_fills_match_core: JSON.stringify(openSeen) === JSON.stringify(openExpected),
        read_back: totals,
        monthly_read_back_matches_selection: JSON.stringify(readBack) === JSON.stringify(expected),
        drug_facts_shown: withFacts ? { rx_id: withFacts.rx_id, drug: withFacts.drug.generic_name, facts: withFacts.facts.length, publisher: withFacts.facts[0].source.publisher } : null,
        atorvastatin_stock: stock,
        staged_events_available: selection.events.length,
        first_staged_event: staged,
        ...(ms(selection.as_of) === ms(END) ? { monthly_read_back: readBack } : {}),
      });
    }
    const version_ = require(path.join(runtimeDir, 'package.json')).version;
    return { interface: 'Real Core ' + version_ + ' over MCP stdio: Infra loads each selection with env.load_seed (data, virtual_now and provenance bundle) and reads env.snapshot; the Agent, bound as the account holder p-2, reads ' + lib.P + 'household.list, fills.list, fills.get for every listed fill, rx.list, rx.get and stores.list; the first staged event, if any, is applied with env.apply_event.', runtime: version_, instants };
  } finally {
    await Promise.allSettled(clients.map(c => c.close()));
    prepared.cleanup();
  }
}

const labelCell = l => l.real.length + ' observed' + (l.differs.length || l.not_observed.length ? ' (' + [['differs', 'differs, not counted'], ['not_observed', 'not observed']].filter(([k]) => l[k].length).map(([k, w]) => w + ': ' + l[k].join(', ')).join('; ') + ')' : '');
function differences(share, labelList) {
  const out = [];
  for (const key of ['store_hours', 'store_services']) {
    const what = key === 'store_hours' ? 'weekly pharmacy hours' : 'services list';
    for (const s of share.observations) {
      const at = share.months.filter(m => m[key].differs.includes(s.store_id)).map(m => m.month);
      if (at.length) out.push('`' + s.store_id + '` has another ' + what + ' on its snapshot' + (at.length > 1 ? 's' : '') + ' of ' + spans(at));
    }
  }
  const dated = share.observations.flatMap(s => s.observations.flatMap(o => o.dated.map(d => '`' + s.store_id + '` is posted ' + d.hours + ' on the single date ' + d.date + ' by `' + o.source_id + '`, which the weekly set cannot carry')));
  out.push(...dated);
  for (const l of labelList.filter(l => l.months_differs)) out.push('`' + l.drug_id + '` states a cited fact differently in ' + spans(lib.months().filter(m => l.months[m] === 'differs')) + ' (' + [...new Set(l.versions.filter(v => v.differs).map(v => v.differs))].join('; ') + ')');
  return out.join('; ');
}
const table = (head, rows) => ['| ' + head.join(' | ') + ' |', '| ' + head.map(() => '---').join(' | ') + ' |', ...rows.map(r => '| ' + r.join(' | ') + ' |')].join('\n');
function renderShare(share, labelList) {
  const t = share.totals, pct = x => Math.round(1000 * x.real / x.of) / 10 + '%', obsPct = x => Math.round(1000 * x.observed / x.of) / 10 + '%', stores = share.observations.length, drugs = Object.values(share.months[0].label_facts).reduce((n, x) => n + x.length, 0);
  const which = s => [['observed', 'observed'], ['continuity', 'by continuity'], ['assumed', 'assumed'], ['differs', 'differs']].filter(([k]) => s[k].length).map(([k, w]) => w + ': ' + s[k].join(', ')).join('; ');
  const split = s => s.observed.length + ' observed + ' + s.continuity.length + ' inferred (' + which(s) + ')';
  const both = x => x.observed + ' observed + ' + x.inferred + ' inferred = ' + x.real;
  const services = o => o.services_same ? 'same as the dataset (' + o.listed + ' listed)' : 'differs: ' + o.listed + ' listed; not listed: ' + o.services_missing.join(', ') + (o.services_extra.length ? '; listed in addition: ' + o.services_extra.join(', ') : '');
  return [
    '## Real share by record kind and month',
    '',
    share.counting,
    '',
    '- Stores: ' + share.stores_rule,
    '- Drug labels: ' + share.labels_rule,
    '- Observed against inferred: ' + share.split_rule,
    '',
    '**Headline.** Of the ' + t.all.of + ' counted items of the window, ' + t.all.observed + ' (' + obsPct(t.all) + ') are **observed**: a public page, snapshot or label version of that very month shows the value. A further ' + t.all.inferred + ' (' + (Math.round(1000 * t.all.inferred / t.all.of) / 10) + '%) are **inferred by continuity**, carried between two observations that agree, and are not observations of their own month. Counting both, the real share is ' + t.all.real + ' of ' + t.all.of + ' (' + pct(t.all) + '). The ' + t.household.of + ' dated household entries are synthetic in every month and are in neither figure.',
    '',
    table(['Store (synthetic name)', 'Source', 'Page', 'Captured', 'Dates on the page', 'Retrieved', 'Raw file SHA-256', 'Pharmacy hours and lunch closure', 'Services'], share.observations.flatMap(s => s.observations.map(o => ['`' + s.store_id + '` ' + s.name, '`' + o.source_id + '`', o.uri, o.at, o.page_dates.from + ' to ' + o.page_dates.to, o.retrieved_on, '`' + o.sha256 + '`', o.hours_same ? 'same as the dataset' + (o.dated.length ? ' on the other days; date-specific hours, not carried by the weekly set: ' + o.dated.map(d => d.day + ' ' + d.date + ' ' + d.hours + (d.note ? ' (' + d.note + ')' : '')).join(', ') : '') : 'differs: ' + o.hours + ', lunch ' + o.lunch, services(o)]))),
    '',
    table(['Drug', 'Label version', 'Published on DailyMed', 'In force in the window', 'Source', 'Read', 'Raw file SHA-256', 'Cited facts'], labelList.flatMap(l => l.versions.map(v => [l.generic_name + ' (`' + l.drug_id + '`)', String(v.version), v.published, v.in_force.from + ' to ' + v.in_force.to, v.source_id ? '`' + v.source_id + '` ' + v.uri : 'not read', v.status === 'cited' ? 'facts read 2026-11-23; label page read ' + v.retrieved_on : v.retrieved_on ? 'retrieved ' + v.retrieved_on : '—', v.sha256 ? '`' + v.sha256 + '`' : v.status === 'cited' ? 'page SHA-256 in evidence/labels/README.md' : '—', v.status === 'cited' ? 'the cited version' : v.status === 'states' ? 'stated as in the cited version' : v.status === 'differs' ? 'differs: ' + v.differs : 'not observed']))),
    '',
    '- Version histories (DailyMed web service, read on ' + labelList[0].history.read_on + '): ' + labelList.map(l => '`' + l.drug_id + '` ' + l.history.uri + ' (SHA-256 `' + l.history.sha256 + '`)').join('; ') + '. The raw files stay private and off the repository; only their SHA-256 is given.',
    '',
    table(['Month', 'Store hours and lunch closure (of ' + stores + ')', 'Store services (of ' + stores + ')', 'Drug label facts (of ' + drugs + ', all observed)', 'Household dated entries (real of all)', 'All kinds: real of all', 'All kinds: observed only'],
      share.months.map(m => [m.month, split(m.store_hours), split(m.store_services), labelCell(m.label_facts), '0 of ' + m.household.synthetic, m.real + ' of ' + m.total + ' (' + m.share + '%)', m.observed + ' of ' + m.total + ' (' + m.observed_share + '%)'])),
    '',
    'Over the window, observed and inferred apart: store hours and lunch closure ' + both(t.store_hours) + ' of ' + t.store_hours.of + ' store-months (' + obsPct(t.store_hours) + ' observed, ' + pct(t.store_hours) + ' counting the inferred months); store services ' + both(t.store_services) + ' of ' + t.store_services.of + ' (' + obsPct(t.store_services) + ' observed, ' + pct(t.store_services) + ' with the inferred); drug label facts ' + both(t.label_facts) + ' of ' + t.label_facts.of + ' drug-months (' + pct(t.label_facts) + ', every one of them observed, with no continuity rule); household dated entries 0 of ' + t.household.of + '. All kinds: ' + both(t.all) + ' of ' + t.all.of + ' — observed only ' + t.all.observed + ' (' + obsPct(t.all) + '), real share counting the inferred months ' + t.all.real + ' (' + pct(t.all) + '). The household\'s dated entries are synthetic in every month; their counts by kind are in the monthly table.',
    '',
    'Limit on dated values: the App carries one weekly hours set and one services list per store, and one fact set per drug, with no dated change, so every historical difference listed above is recorded here and is not delivered at its own date. The differences are: ' + differences(share, labelList) + '. Delivering them would need dated hours, services and label facts in the seed schema, new events and changes under `src/`, work the approved plan does not describe; the months concerned therefore count as "differs" or "assumed" and never as real.',
    '',
  ];
}
function render(report) {
  const k = Object.fromEntries(report.record_kinds.map(x => [x.kind, x]));
  const label = kind => kind.replace(/_/g, ' ') + 's';
  const lines = [
    '# Mendwell delivery dataset: coverage',
    '',
    report.scope,
    '',
    '- Dataset: `' + report.dataset_id + '`; window ' + report.window.from + ' to ' + report.window.to + ' inclusive; time zone `' + report.time_zone + '`; reference clock (the fixture clock) `' + report.reference_clock + '`.',
    '- Reproduce: ' + report.reproduce.map(c => '`' + c + '`').join(', then ') + ' from `apps/mendwell-pharmacy`. This file and `COVERAGE.json` are written by `dataset/coverage.cjs`.',
    '- Generator: `' + report.generator.tool + '`, seed ' + report.generator.seed + '. ' + report.generator.seed_note,
    '- Counting: ' + report.counting,
    '- Smoke fixture and delivery dataset: `fixtures/minimal.json` and this dataset share the household and the catalog (equal at the fixture clock, store stock included, checked by `tests/t32-dataset.test.cjs`) but have independent histories. The fixture serves the business tests, the examples and the proposal\'s example events; the dataset serves evaluation, and Tasks select their history from it with `dataset/as-of.cjs`. Their IDs overlap but name different records: the dataset uses the App\'s own runtime series (`rx-1`, `f-1`, `cl-1`, `g-1`, `n-1`, …), while the fixture keeps its history in the `h` series and its task-timeline notices in the `t` series; the fixture\'s `f-15`, `rx-9`, `g-3` and the other IDs named by the proposal\'s example events are not the dataset\'s.',
    '',
    '## Sources',
    '',
    table(['File', 'Role', 'Kind', 'Bytes', 'SHA-256'], report.sources.map(s => ['`' + s.file + '`', s.role, s.kind, String(s.bytes), '`' + s.sha256 + '`'])),
    '',
    'Method: ' + report.method.map(m => '`' + m.file + '` (`' + m.sha256.slice(0, 16) + '…`)').join(', ') + '; full hashes in `COVERAGE.json`.',
    '',
    '## Record kinds, IDs and date fields',
    '',
    table(['Kind', 'Source', 'Found at', 'Stable ID', 'Date field', 'Dated entries', 'Distinct dates', 'Earliest', 'Latest'], report.record_kinds.map(x => [x.kind, '`' + x.source + '`', '`' + x.list + '`', '`' + x.id + '`', x.date_field, String(x.records), String(x.distinct_dates), x.earliest, x.latest])),
    '',
    'Excluded from date counts:',
    '',
    ...report.exclusions.map(e => '- ' + e.records + ' (' + e.count + '): ' + e.reason),
    '- Invalid or missing occurrence dates: ' + report.invalid_dates + (report.invalid.length ? ' (' + report.invalid.map(i => i.kind + ' ' + i.id).join(', ') + ')' : '') + '; records outside the window: ' + report.outside_window + (report.outside.length ? ' (' + report.outside.map(i => i.kind + ' ' + i.id).join(', ') + ')' : '') + '.',
    '',
    '## Totals',
    '',
    '- Dated entries in `' + FILES.full + '`: ' + report.totals.records + ' (one per record\'s occurrence date, plus the closing of each closed fill, each pharmacist note and the revocation of each revoked grant, which are dated changes of a record rather than records of their own), of which ' + report.totals.counted + ' have a valid occurrence date in the window (' + lib.KINDS.map(x => k[x.kind].records + ' ' + label(x.kind)).join(', ') + '). App records (`plugin.records`: people, prescribers, drugs, plans, stores, cards, prescriptions, fills and grants): ' + report.totals.app_records + '.',
    '- Replay steps in `' + FILES.replay + '`: ' + report.totals.replay_steps + '.',
    '- Coverage figure: **' + report.distinct_dates.coverage + '** distinct dates. ' + report.distinct_dates.coverage_basis + ' ' + report.distinct_dates.coverage_note + ' Per source: ' + Object.entries(report.distinct_dates.by_source).map(([f, n]) => '`' + f + '` ' + n).join(', ') + '; global deduplicated count over both sources: ' + report.distinct_dates.global + '.',
    '- Earliest date ' + report.earliest + ', latest date ' + report.latest + '. Months without a requested fill: ' + (report.months_without_fills.length ? report.months_without_fills.join(', ') : 'none') + '.',
    '',
    '## Real and synthetic',
    '',
    '- Files: `' + FILES.base + '` and `' + FILES.full + '` are mixed (synthetic household, catalog and records with the reused label facts in the drug catalog and the observed store hours and services); `' + FILES.replay + '` is synthetic.',
    '- Dated entries: real ' + report.provenance.real + ', synthetic ' + report.provenance.synthetic + ', mixed ' + report.provenance.mixed + '. ' + report.provenance.note,
    '- Store records (' + report.provenance.store_facts.records + ', ' + report.provenance.store_facts.status + '): real are the ' + report.provenance.store_facts.real + '; synthetic are ' + report.provenance.store_facts.synthetic + '. ' + report.provenance.store_facts.method + ' Brand names replaced: ' + report.provenance.store_facts.renamed.map(r => '"' + r.from + '" as "' + r.to + '"').join(', ') + '. ' + report.provenance.store_facts.assumption + ' ' + report.provenance.store_facts.archive_index,
    '',
    table(['Store (synthetic name)', 'Source', 'Page', 'Saved', 'Dates on the page', 'Raw page SHA-256', 'Pharmacy hours', 'Lunch closure', 'Services (as kept)', 'On the page'], report.provenance.store_facts.stores.map(x => ['`' + x.store_id + '` ' + x.name, '`' + x.source_id + '`', x.uri, x.collected_at, x.page_dates.from + ' to ' + x.page_dates.to, '`' + x.sha256 + '`', x.hours, x.lunch, x.services.join(', '), x.services_listed + ' listed' + (x.repeated.length ? '; repeated once: ' + x.repeated.join(', ') : '') + (x.dropped.length ? '; dropped: ' + x.dropped.join(', ') : '') + (x.renamed.length ? '; renamed: ' + x.renamed.join(', ') : '')])),
    '',
    '- Label facts (' + report.provenance.label_facts.facts + ', reused; ' + report.provenance.label_facts.counted_as_real + ' counted as real data in use): ' + report.provenance.label_facts.rule,
    '',
    table(['Label source', 'Drug', 'Facts', 'Read on', 'Cited version (published on DailyMed)', 'Months real (of ' + lib.months().length + ')', 'Months not counted', 'Prescriptions', 'Fills', 'First fill', 'Last fill', 'Counted as real'], report.provenance.label_facts.labels.map(l => ['`' + l.source_id + '`', l.generic_name + ' (`' + l.drug_id + '`)', String(l.facts), l.read_on, l.version + ' (' + l.published + ')', String(l.months_real), [['differs', 'differs'], ['not observed', 'not observed']].filter(([k]) => lib.months().some(m => l.months[m] === k)).map(([k, w]) => spans(lib.months().filter(m => l.months[m] === k)) + ' (' + w + ')').join('; ') || 'none', String(l.prescriptions), String(l.fills), l.first_fill || '—', l.last_fill || '—', l.used ? 'yes' : 'no'])),
    '',
    '- Drugs the records name (prescriptions, cash prices and store stock): ' + report.provenance.label_facts.named_drugs.length + '; each carries label facts from its cited DailyMed label. Without label facts: ' + (report.provenance.label_facts.without_label_facts.length ? report.provenance.label_facts.without_label_facts.join(', ') : 'none') + '.',
    '',
    table(['Partition', 'From', 'To', 'Dated entries', 'Replay steps'], report.partitions.map(p => [p.partition, p.from, p.to, String(p.records), String(p.replay_steps)])),
    '',
    '## Monthly coverage',
    '',
    table(['Month', 'Prescriptions', 'Fills', 'Closings', 'Claims', 'Plan requests', 'Renewals', 'Prepayments', 'Charges', 'Refusals', 'Pharmacist notes', 'Grants', 'Notices', 'Dated entries', 'Replay steps', 'Distinct dates (entries)', 'Distinct dates (with replay log)', 'After reference clock', 'Real', 'Synthetic'],
      report.monthly.map(m => [m.month, m.prescriptions, m.fills, m.fill_closings, m.claims, m.plan_requests, m.renewals, m.authorizations, m.charges, m.refusals, m.pharmacist_notes, m.grants + m.grant_revocations, m.notices, m.records, m.replay_steps, m.distinct_dates, m.distinct_dates_with_replay_log, m.records_after_reference_clock, m.real, m.synthetic].map(String))),
    '',
    'Grants counts grants given and revoked. Per-date counts are in `COVERAGE.json` (`dates`).',
    '',
    ...renderShare(report.provenance.real_share, report.provenance.label_facts.labels.filter(l => l.used)),
    '## Household calendar and simplifications',
    '',
    '- Trips (no counter visits by the travellers; early refills before them): ' + report.household.trips.map(t => t.from + ' to ' + t.to + ' (' + t.what + ')').join('; ') + '.',
    '- ' + report.household.replaced_without_renewal.filter(r => r.replaced_by).length + ' prescriptions whose last refill was requested before the yearly visit, and collected no earlier than 45 days before it, are not renewed: the replacement comes from that visit (' + report.household.replaced_without_renewal.filter(r => r.replaced_by).map(r => r.rx_id + ' by ' + r.replaced_by + ', ' + (r.days_between >= 0 ? r.days_between + ' days after the last refill' : 'received while its last refill, requested on ' + r.last_refill_requested.slice(0, 10) + ', waited to be collected')).join('; ') + '). For a prescription used up or expired at any other time a renewal is requested, within two days of the last refill when it is used up (' + Object.entries(report.household.renewal_requests).map(([k, n]) => n + ' ' + k).join(', ') + ' renewal requests)' + (report.household.replaced_without_renewal.some(r => !r.replaced_by) ? '; ' + report.household.replaced_without_renewal.filter(r => !r.replaced_by).map(r => r.rx_id + ', used up on ' + r.last_refill_collected.slice(0, 10)).join(', ') + ', gets its renewal request after the window ends' : '') + '.',
    '- Supply method: ' + report.household.supply_method,
    '- Supply gaps: ' + (report.household.supply_gaps.length ? report.household.supply_gaps.length + ' (' + report.household.supply_gaps.map(g => g.key + ' ' + (g.kind === 'no_pickup' ? 'never collected' : g.days + ' days from ' + g.from + ' to ' + g.to + (g.after_loss ? ', after the lost supply ' + g.after_loss + ' until the replacement ' + g.fill_id + ' was collected' : ''))).join('; ') + ')' : 'none') + '; ' + (report.household.supply_gaps.every(g => g.after_loss) ? 'no other maintenance regimen runs out between pickups or before ' + LAST + '.' : 'see the list.'),
    '- Supply on hand when a refill is requested: ' + report.household.supply_on_hand.min + ' to ' + report.household.supply_on_hand.max + ' days, ' + report.household.supply_on_hand.median + ' at the median (' + report.household.supply_on_hand.requests + ' maintenance requests; a documented lost supply counts as nothing on hand); ' + report.household.supply_on_hand.too_soon + ' of ' + report.household.supply_on_hand.claims + ' claims are rejected as too soon.',
    '- ' + (report.household.stores_open_every_day ? 'The three stores\' pharmacies are open every day of the week, as the store pages show, so a store-closed refusal at the counter happens outside a day\'s hours' : 'A store-closed refusal at the counter happens outside a day\'s hours or on a day the store is closed') + ': ' + report.household.store_closed.length + ' in the dataset (' + report.household.store_closed.map(r => r.fill_id + ' at ' + r.store_id + ', ' + r.at).join('; ') + ').',
    '- Every donepezil fill goes through its own prior authorization (' + report.household.prior_authorizations.requests + ' requests for ' + report.household.prior_authorizations.fills + ' fills): in this App an approved request waives the rule for its own fill only, a simplification of real drug plans, where an approval usually covers a period of time.',
    '- Elena\'s fills at Maple Avenue (`st-1`) while she stays with the household: ' + report.household.elena_at_maple_avenue.from + ' to ' + report.household.elena_at_maple_avenue.to + '; the household\'s fills at Harbor Street (`st-2`): ' + report.household.household_at_harbor_street.from + ' to ' + report.household.household_at_harbor_street.to + '.',
    '',
    '## Gaps',
    '',
    ...report.gaps.map(g => g.kind === 'real_data_anchor' ? '- No real pharmacy records (' + g.status + '): ' + g.reason : g.kind === 'mail_history' ? '- No Mail history (' + g.status + '): ' + g.reason : '- ' + g.from + ' to ' + g.to + ' (' + g.days + ' days without any App record): ' + g.reason),
    '',
    '## Changed work against the approval baseline',
    '',
    '- `' + report.changed_work.baseline + '`: ' + report.changed_work.approved + '. ' + report.changed_work.change,
    '',
    '## Representative records',
    '',
    table(['Example', 'Fill', 'Patient', 'Drug', 'Store', 'Requested', 'Outcome', 'Claims', 'Plan requests', 'Payment', 'Refusals', 'Pharmacist notes'], report.representative.map(r => [r.example, r.fill_id, r.patient, r.drug + ' × ' + r.quantity, r.store_id, r.requested_at, r.state, r.claims.join('; '), r.plan_requests.join('; ') || '—', r.payment || (r.cash ? 'cash ' + r.cash : '—'), r.refusals.join('; ') || '—', r.notes.join('; ') || '—'])),
    '',
    'Timelines and notices of these fills are in `COVERAGE.json` (`representative`).',
    '',
  ];
  if (report.loading) {
    const l = report.loading, last = l.instants[l.instants.length - 1];
    lines.push('## Loading and query demonstration', '', l.interface, '',
      table(['As of', 'Seed ID', 'env.load_seed', 'Core clock', 'Steps applied / withheld', 'Timers committed', 'Fills in selection / listed by the Agent', 'Listed as the grants allow', 'Fill states equal the App reads', 'Latest request'],
        l.instants.map(x => [x.as_of, '`' + x.seed_id + '`', x.load.status + ', ' + x.load.loaded_objects + ' objects, bundle `' + x.load.bundle_dataset_id + '`, automated checks ' + x.load.automated_checks, x.agent_clock,
          x.steps_applied + ' / ' + x.steps_withheld, String(x.timers_committed), x.fills_in_selection + ' / ' + x.fills_listed_by_agent, x.listed_ids_match_grants ? 'yes' : 'no', x.states_match_app_reads ? 'yes' : 'no', x.latest_requested_at || '—'])),
      '',
      table(['As of', 'Claims', 'Plan requests', 'Charges', 'Refusals', 'Grants', 'Notices', 'Monthly read-back equals the selection', 'Open fills (Agent sees the same)', 'Drug facts on rx.get', 'Atorvastatin stock', 'Staged events', 'First staged event applied'],
        l.instants.map(x => [x.as_of, x.read_back.claims, x.read_back.plan_requests, x.read_back.charges, x.read_back.refusals, x.read_back.grants, x.read_back.notices, x.monthly_read_back_matches_selection ? 'yes' : 'no', (x.open_fills.join(', ') || 'none') + (x.open_fills_match_core ? ' (yes)' : ' (no)'),
          x.drug_facts_shown ? x.drug_facts_shown.facts + ' facts of ' + x.drug_facts_shown.drug + ' (' + x.drug_facts_shown.rx_id + ', ' + x.drug_facts_shown.publisher + ')' : '—', x.atorvastatin_stock.join(', '), x.staged_events_available,
          x.first_staged_event ? x.first_staged_event.operation + ' at ' + x.first_staged_event.at + ': ' + x.first_staged_event.status + '; then ' + x.first_staged_event.target_after : '—'].map(String))),
      '', 'Record counts are read back from env.snapshot; the Agent sees the fills of the patients the account holder may see at that instant (own, a guardian\'s, and those shared with a view or refill grant), each through fills.get. The row at ' + (l.instants.find(x => x.timers_committed > 0) || last).as_of + ' cuts one millisecond after a fill\'s return deadline passed with no later step yet: the selection commits that return to stock (with its claim reversal and notices) at its due time, as the App\'s next write would, so the seed and Core\'s reads agree. rx.get shows the cited label facts with the most recently received prescription the account holder may see. At ' + last.as_of + ' the whole window is loaded; its monthly read-back (`loading.instants[].monthly_read_back` in `COVERAGE.json`) equals the monthly table above, which `dataset/coverage.cjs` checks.', '');
  }
  return lines.join('\n');
}

async function report({ runtimeDir, files = lib.load() } = {}) {
  const out = compute(files);
  out.loading = await demonstrate(runtimeDir, files);
  return out;
}

async function main() {
  const argv = process.argv.slice(2);
  const option = (name, fallback) => { const i = argv.lastIndexOf(name); return i >= 0 ? argv[i + 1] : fallback; };
  const runtimeDir = path.resolve(option('--runtime', process.env.PALE_RUNTIME_ROOT || path.join(lib.ROOT, '..', '..', 'runtime')));
  const out = await report({ runtimeDir });
  const end = out.loading.instants[out.loading.instants.length - 1];
  const fresh = { [OUT.json]: lib.pretty(out), [OUT.md]: render(out) };
  const monthlyOk = out.monthly.every(m => Object.keys(end.monthly_read_back[m.month]).every(key => end.monthly_read_back[m.month][key] === m[key]));
  if (!monthlyOk) throw Error('The monthly counts read back through MCP differ from the computed coverage.');
  const failed = out.loading.instants.filter(x => x.load.automated_checks !== 'pass' || !x.listed_ids_match_grants || !x.states_match_app_reads || !x.open_fills_match_core || !x.monthly_read_back_matches_selection || x.agent_clock !== x.as_of);
  if (failed.length) throw Error('The loading demonstration failed at ' + failed.map(x => x.as_of).join(', ') + '.');
  if (argv.includes('--check')) {
    const differs = Object.keys(fresh).filter(rel => !fs.existsSync(lib.file(rel)) || fs.readFileSync(lib.file(rel), 'utf8') !== fresh[rel]);
    console.log(differs.length ? 'coverage report differs: ' + differs.join(', ') : 'coverage report is up to date: ' + out.totals.records + ' dated entries, ' + out.distinct_dates.coverage + ' distinct dates (' + out.distinct_dates.global + ' with the replay log), ' + out.earliest + ' to ' + out.latest);
    process.exitCode = differs.length ? 1 : 0;
    return;
  }
  for (const [rel, text] of Object.entries(fresh)) fs.writeFileSync(lib.file(rel), text);
  console.log(JSON.stringify({ records: out.totals.records, replay_steps: out.totals.replay_steps, distinct_dates: out.distinct_dates.coverage, with_replay_log: out.distinct_dates.global, earliest: out.earliest, latest: out.latest }));
}

if (require.main === module) main().catch(e => { console.error(e.message); process.exit(1); });
module.exports = { compute, render, monthlyOf, visibleTo, OUT, INSTANTS, instantsOf, KINDS, LABEL_HISTORY };
