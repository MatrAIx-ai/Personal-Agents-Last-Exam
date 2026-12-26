'use strict';
const lib = require('./lib.cjs');

const COLLECTED = '2026-12-12';
const TERMS = {
  2025: { deductible: { individual_cents: 150000, family_cents: 300000 }, oop_max: { individual_cents: 780000, family_cents: 1560000 }, coinsurance_pct: 25, copays: { office: 3000, specialist: 6000, therapy: 3000 } },
  2026: { deductible: { individual_cents: 200000, family_cents: 400000 }, oop_max: { individual_cents: 820000, family_cents: 1640000 }, coinsurance_pct: 25, copays: { office: 3000, specialist: 6000, therapy: 3000 } },
  2027: { deductible: { individual_cents: 250000, family_cents: 500000 }, oop_max: { individual_cents: 860000, family_cents: 1720000 }, coinsurance_pct: 25, copays: { office: 3000, specialist: 6000, therapy: 3000 } },
};
const REGISTRY = {
  prescriber: 'Family Medicine', clinic: 'Orthopaedic Surgery', therapy: 'Clinic/Center, Physical Therapy', hospital: 'General Acute Care Hospital', imaging: 'Radiology, Diagnostic Radiology',
};
const STEADY_BEFORE = '2025-01-01';
const PROVIDERS = {
  'pv-1': { kind: 'prescriber', name: 'SUMMIT MEDICAL GROUP, PLLC', specialty: 'Family Medicine', address: { street: '1208 MERCHANTS DR', town: 'KNOXVILLE', state: 'TN' }, last_updated: '2015-11-02', page: { query: 'Family Medicine, Knoxville', rows: 200, bytes: 374840, sha256: 'ca383dd6aa32f1c5618591a0c6c186c3a12f1c5188fc32044df18084d9444ac9' } },
  'pv-2': { kind: 'clinic', name: 'TENNESSEE ORTHOPAEDIC ALLIANCE PA', specialty: 'Orthopaedic Surgery', address: { street: '1819 CLINCH AVE STE 106', town: 'KNOXVILLE', state: 'TN' }, last_updated: '2023-10-12', page: { query: 'Orthopaedic Surgery, Knoxville', rows: 55, bytes: 94084, sha256: 'e67e352ad90ba5e05d0b23b93754d9da4accdce733ec55d28787567c928ffeb3' } },
  'pv-3': { kind: 'therapy', name: 'THERAPY PLUS LLC', specialty: 'Clinic/Center, Physical Therapy', address: { street: '4108 ASHEVILLE HWY', town: 'KNOXVILLE', state: 'TN' }, last_updated: '2020-07-10', page: { query: 'Physical Therapy, Knoxville', rows: 82, bytes: 125738, sha256: 'ac93290839a47cc612481a03b0f1c3c0115fc4811d673ae17ac815152a33e2c3' } },
  'pv-4': { kind: 'hospital', name: 'FORT SANDERS REGIONAL MEDICAL CENTER', specialty: 'General Acute Care Hospital', address: { street: '1901 W CLINCH AVE', town: 'KNOXVILLE', state: 'TN' }, last_updated: '2023-11-21', page: { query: 'General Acute Care Hospital, Knoxville', rows: 42, bytes: 60407, sha256: 'c5c30e5371603ce9f946934cf763fd5766eeed81dacb213d2d2cf0b2f6e05635' } },
  'pv-5': { kind: 'imaging', name: 'ASSOCIATION OF UNIVERSITY RADIOLOGISTS, PC', specialty: 'Radiology, Diagnostic Radiology', address: { street: '1415 OLD WEISGARBER RD, STE 150', town: 'KNOXVILLE', state: 'TN' }, last_updated: '2015-02-26', page: { query: 'Radiology, Knoxville', rows: 65, bytes: 99136, sha256: 'b6dba32afc48c4b42a32395359503705be85b3849e843957e247656c3ca75905' } },
  'pv-6': { kind: 'hospital', name: 'MORRISTOWN HAMBLEN HOSPITAL ASSOCIATION', specialty: 'General Acute Care Hospital', address: { street: '908 WEST FOURTH NORTH STREET', town: 'MORRISTOWN', state: 'TN' }, last_updated: '2023-11-21', page: { query: 'General Acute Care Hospital, Morristown', rows: 2, bytes: 3408, sha256: 'e21afde6f80da3279af247b88ac8baf44dcfe3d9b7986c80845f94512c2bc5b4' } },
};
const DRUG = { service_id: 'svc-semaglutide-1', brand: 'OZEMPIC', ingredient: 'semaglutide', effective: '2026-01-01', drug_list: { tier: 3, marks: ['PA', 'QL'] } };
const PUBLISHED_NAMES = [...Object.values(PROVIDERS).map(p => p.name), DRUG.brand];
const PA_RULES = {
  'svc-semaglutide-1': { source_ids: ['insurer-drug-list'], effective: DRUG.effective, reason: 'The drug list marks the drug PA, prior authorization required.' },
  'svc-arthroscopy': { source_ids: ['insurer-prior-authorization-list'], effective: '2026-12-01', from_age: 18, reason: 'The insurer\'s requirements in force from December 1, 2026 name arthroscopy as needing prior authorization, and the plan\'s state is one of the states they cover. They give an age limit, 18 and older, for most procedures of the entry, all those of the knee among them. The App\'s rule looks at no age, so the rule is mixed; the only member with such a claim or authorization is an adult.' },
  'svc-physical-therapy': { source_ids: [], effective: null, reason: 'The insurer\'s requirements in force from December 1, 2026 were searched from the first page to the last: none of their categories and entries is physical, occupational or other outpatient therapy, so no source supports this rule. The App keeps it because the approved proposal\'s example event requests a prior authorization for therapy.' },
};
const VISIT_LIMIT = 20;

const PUF = 'https://download.cms.gov/marketplace-puf/';
const SBC = 'https://www.uhc.com/ifp/sbc.69443TN0140016-01.en.';
const PDL = 'https://www.uhc.com/content/dam/uhcdotcom/en/Pharmacy/PDFs/IFP-PY2026-Updates-to-your-Prescription-Drug-List';
const PA_LIST = 'https://www.uhcprovider.com/content/dam/provider/docs/public/prior-auth/exchanges/UHC-Exchange-Plans-Advance-Notification-PA-Eff-12-1-26.pdf';
const puf = (year, name, file, rows, bytes, sha256) => ({ year, name, url: PUF + year + '/' + file, rows, bytes, sha256, citation: 'Centers for Medicare & Medicaid Services. (' + (year - 1) + '). ' + year + ' Health Insurance Exchange Public Use Files (' + name + ') [Data file and code book]. Retrieved from http://www.cms.gov/CCIIO/Resources/Data-Resources/marketplace-puf.html' });
const SOURCES = [
  { source_id: 'cms-exchange-puf', title: 'Health Insurance Exchange Public Use Files, plan years 2025, 2026 and 2027', publisher: 'Centers for Medicare & Medicaid Services', url: 'https://www.cms.gov/marketplace/resources/data/public-use-files', collected: COLLECTED, used_for: 'The plan terms of 2025, 2026 and 2027 (first source for 2027, second for 2025 and 2026).', terms: 'data.gov lists the files under https://www.usa.gov/publicdomain/label/1.0/ (U.S. public domain). The CMS user agreement asks that altered data not be presented as CMS data and gives the citation format used here.',
    files: [
      puf(2025, 'Plan Attributes PUF', 'plan-attributes-puf.zip', 24527, 1070786, 'dcfe14c4be25c2db9d00e1fb013c83ae26af46bee49e889accc711325ef45a13'),
      puf(2025, 'Benefits and Cost Sharing PUF', 'benefits-and-cost-sharing-puf.zip', 1645350, 13405025, '930fc8ee735a18f3ea032b8e8144b027664315c23801d2e024c49965860ca4c0'),
      puf(2026, 'Plan Attributes PUF', 'plan-attributes-puf.zip', 22059, 1001032, '954e697885efcb709aed0be1de14075afe11704bf3447372960d08c879950af2'),
      puf(2026, 'Benefits and Cost Sharing PUF', 'benefits-and-cost-sharing-puf.zip', 1457952, 12450787, 'aa2d6874704bc951ed28792af3e65a4bd5b48eb3dbc086325f5ce053f08d8682'),
      puf(2027, 'Plan Attributes PUF', 'plan-attributes-puf.zip', 20076, 872733, '25bee7b3122ebf9fb49c3b4eee6fbbf65e9c099785c4e019477ab71b363bdcd9'),
      puf(2027, 'Benefits and Cost Sharing PUF', 'benefits-and-cost-sharing-puf.zip', 1321238, 10565577, 'dbbf8a6c64e44cd6604e1f6dc23e04a0baf6f9fae8186540d73e1463db9d734c'),
    ] },
  { source_id: 'insurer-benefit-summaries', title: 'Summary of Benefits and Coverage of the same plan, 2025 and 2026', publisher: 'The insurer of the reference product', url: 'https://www.uhc.com/ifp/', collected: COLLECTED, used_for: 'The plan terms of 2025 and 2026 (first source) and the yearly limit of ' + VISIT_LIMIT + ' physical therapy visits the claims stay within.', terms: 'No licence is stated. Facts only (amounts, the visit limit); no text, logo or page picture is in the dataset. The Plan Attributes PUF gives each address in its column URLForSummaryofBenefitsCoverage.',
    files: [
      { year: 2025, name: 'Summary of Benefits and Coverage', url: SBC + '2025.pdf', pages: 6, bytes: 206622, sha256: '63ad7dc3586a57d4ce5dcd9d71b27a1f717fc1f56b8d3795eaf119acab4a596a' },
      { year: 2026, name: 'Summary of Benefits and Coverage', url: SBC + '2026.pdf', pages: 12, bytes: 569302, sha256: '8ab0812426848908a55ca9b2f81f63fe6de958eb08f67effa5e80d89d5dd7eb3' },
    ] },
  { source_id: 'provider-registry', title: 'National Plan and Provider Enumeration System (NPPES), NPI Registry', publisher: 'Centers for Medicare & Medicaid Services', url: 'https://npiregistry.cms.hhs.gov/', collected: COLLECTED, used_for: 'The names, specialties and addresses of the six providers.', terms: 'CMS discloses the registry to the public under the Freedom of Information Act, free of charge. Each of the six providers carries the published name, specialty and address of one entry; its network status and every claim, denial and amount beside it are invented.',
    files: [
      { name: '30 query results (five specialties in each of six towns of the plan\'s state)', queries: 30, rows: 751, distinct_organisations: 679, bytes: 1311988, sha256: '2dc713989a78cde6ed72211c318a75445e6aed210050c163089d3cf2732d576a', hash_rule: 'SHA-256 over the 30 files\' own SHA-256 values in hexadecimal, sorted, one per line.' },
      ...Object.entries(PROVIDERS).map(([id, p]) => ({ name: 'One of the 30, with the entry of ' + id + ': ' + p.page.query, one_of: 'the 30 query results', rows: p.page.rows, bytes: p.page.bytes, sha256: p.page.sha256 })),
    ] },
  { source_id: 'insurer-drug-list', title: 'Prescription Drug List of the same insurer, the plan\'s state, 2026 plan year, edition effective January 1, 2026, with its updates of January 1, February 1, May 1 and July 1, 2026', publisher: 'The insurer of the reference product', url: 'https://www.uhc.com/member-resources/pharmacy-benefits/prescription-drug-lists/individual-exchange', collected: COLLECTED, used_for: 'The brand, the tier and the requirement marks of the prior-authorization drug, and that no update of 2026 names it.', terms: 'No licence is stated. Facts only (brand, tier, marks); no text, logo or page picture is in the dataset. Where the real-data report in evidence/data draws a record of this source, it shows a small crop of the page as evidence. The address is the page that offers the list and its updates; no address of the list\'s own file was recorded.',
    files: [
      { year: 2026, name: 'Prescription Drug List, 2026, January edition', pages: 53, bytes: 1730715, sha256: 'd884842fae7a8816d4a605e255e68e97bf9f33c0dd33f4f0ac90dbfebd12d23f' },
      { year: 2026, name: 'Update effective January 1, 2026', url: PDL + '-TN.pdf', pages: 11, bytes: 2605153, sha256: 'b641b4ea286db9e3dcd1bd9f88c74a71dcc2a1ae2f084e6dc1f2c3a1f2feec82' },
      { year: 2026, name: 'Update effective February 1, 2026', url: PDL + '-Eff02012026.pdf', pages: 2, bytes: 131473, sha256: 'ed45a5859644e0c23745b75a76492494634e4cc0327a2fe86d198da41b24f503' },
      { year: 2026, name: 'Update effective May 1, 2026', url: PDL + '-Eff05012026.pdf', pages: 1, bytes: 258609, sha256: 'e67df8bd6da82d58d99a41de5a3e129f7d9c8426c394c3fc2c115eacdec24c1a' },
      { year: 2026, name: 'Update effective July 1, 2026', url: PDL + '-Eff07012026.pdf', pages: 1, bytes: 249919, sha256: '7eef7c10a6f314d3ea2fd72aef89ae367b4425aeb9f9c94d1dab90b1b1cccfb2' },
    ] },
  { source_id: 'insurer-prior-authorization-list', title: 'Prior authorization requirements for the same insurer\'s individual Exchange plans, effective December 1, 2026', publisher: 'The insurer of the reference product', url: PA_LIST, collected: COLLECTED, used_for: 'Whether a published list supports the App\'s rules on arthroscopy and outpatient physical therapy.', terms: 'No licence is stated. Facts only (which procedures need prior authorization, for whom, where and from when); no text, procedure code, logo or page picture is in the dataset. Where the real-data report in evidence/data draws a record of this source, it shows a small crop of the page as evidence.',
    files: [{ year: 2026, name: 'Prior authorization requirements, effective December 1, 2026', url: PA_LIST, pages: 34, bytes: 922833, sha256: '3b5b07fccd804f3b2f4304b3cfe2ec5ff379caababc5d2d53d0d808ecebb3d47' }] },
];
const SELECTION = {
  plan_terms: 'From the Plan Attributes and Benefits and Cost Sharing files of the three years: the medical plans of the reference product\'s insurer for individuals that are offered in all three years (196 base plans), are an EPO in each (84), and have flat dollar copays for primary care, specialist and outpatient rehabilitation visits in each (61). Exactly one of them is offered in the state chosen for the household, and it is used, for every year. Its amounts are the first network tier\'s, unchanged. The benefit rows of the same files agree with the way the App prices its services in all three years: 25% after the deductible for laboratory tests, imaging and X-rays, outpatient surgery and emergency care (and for hospital stays, which the App does not have), and a flat copay for physical therapy. One row has no exact counterpart: an office visit with a nurse or a physician assistant costs 25% after the deductible there, while the App charges its nurse phone consultation, which the files do not list, the copay of an office visit. Employer plans publish no such file, so an individual-market plan stands in for the household\'s employer plan.',
  provider: 'From the 679 distinct active organisations collected, the 489 whose entry was last updated before January 1, 2025, the first day of the window, and of these the 345 last updated in 2015 or later, because an entry left untouched for longer may describe a body that has closed. The rule by date also leaves out every entry changed since January 1, 2025; and an old entry says what the registry prints, not that the practice is still at that address. Of the 345, 184 have as primary registry taxonomy the one of a kind the App needs (' + Object.entries(REGISTRY).map(([k, v]) => k + ': ' + v).join('; ') + ') and their practice in the plan\'s state and in one of the six towns queried: Johnson City, Kingsport, Knoxville, Maryville, Morristown and Oak Ridge. Left out are the organisations whose name holds the last name of the entry\'s authorized official or one of the titles MD, DO, DPM and DR (8 entries), because an invented claim or denial must not stand beside a private person\'s name. Left out too are the organisations whose name holds a word of another of the five kinds and none of the kind of their taxonomy (5 entries), which leaves 171. The words of a kind begin with FAMILY, FAMILIES or PRIMARY CARE for a prescriber, with ORTHO for a clinic, with THERAP, PHYSIO or REHAB for therapy, with HOSPITAL for a hospital, and with IMAGING or RADIOLOG for imaging. Names are compared by whole words, in capitals and without full stops, so M.D. counts as MD. The home town is the town queried that has entries of all five kinds, and of two such towns the one with more entries: Knoxville with 90, against Johnson City with 26. There, for each kind, the entries are sorted by the SHA-256 of the text “larkfield-health.providers.v1:” followed by the registry number, and the first is taken (42, 9, 34, 1 and 4 candidates for pv-1 to pv-5); the second hospital, pv-6, is the first of the 11 hospitals in the other five towns in the same order. The answer for Family Medicine in Knoxville holds 200 rows and may be cut off there; the choice is made from the rows collected. Each entry is copied as the registry prints it, capitals included: the organisation name, the wording of the primary taxonomy, the street of the practice (two address lines joined by a comma), its town and its state. Postal codes, telephone numbers, registry numbers and the names of the officials are left out. The six entries were last updated on ' + Object.values(PROVIDERS).map(p => p.last_updated).join(', ').replace(/, ([^,]*)$/, ' and $1') + ', in the order pv-1 to pv-6, and each can be looked up in the registry by its name, street and town.',
  drug_list: 'The approved proposal leaves the pharmacy drug open (“a drug that the seed lists as a service”); the App uses a weekly semaglutide injection, and the one entry of such an injection is read from the list. The list prints it by its brand, OZEMPIC, among the antidiabetic agents, with tier 3 and the marks PA (prior authorization required) and QL (quantity limit), and prints no strength. The App shows the brand as printed and adds the ingredient in brackets; the 1 mg pen and the four-week supply are the App\'s own detail, for which the list is not cited. The page also offers four updates of the 2026 list. None names the drug, under its brand or its ingredient, so the January entry stood all year. The updates of February, May and July say “All states” beside each change; the one of January 1 is for the plan\'s state, and its printed page numbers run from 1 to 7 and from 10 to 13. The list itself is the edition effective January 1, 2026, so the changes of that day are already in it, and the two page numbers that the update skips cannot change the 2026 entry.',
  pa_list: 'The requirements were searched from the first page to the last for the two medical services among the App\'s three rules. They cover members receiving care in 29 states, the plan\'s among them. Arthroscopy stands there, for most of its procedures and all those of the knee from the age of 18, with a note that the place of service may also be reviewed in the plan\'s state, which the App does not model; the requirements do not apply to emergency or urgent care. No form of outpatient therapy stands there. The requirements also name services for which the App asks no authorization, magnetic resonance imaging of the knee for adults among them: the three services are the App\'s own choice, accepted in review with the fixture, and not a copy of the insurer\'s list (the approved proposal names the workflow, uses physical therapy in an example and leaves the drug open; it prescribes no list), and knee magnetic resonance imaging is the difference that concerns a service the App has.',
};
const MONTH_RULE = 'These facts are yearly or undated, so a month counts what was in force in it, one record kind at a time; the kinds are not added up. Plan terms: the record of the month\'s plan year, as published for that year; the 2027 record takes effect after the window and is counted in the totals only. Providers: each of the six registry entries was last updated before January 1, 2025, and the entries were read on December 12, 2026, so each stood as read through the whole window, and the six count as mixed in every month. Drug list: the 2026 list from January 2026 on; none of its four updates of the year names the drug. For 2025 there is no list to read: the insurer\'s page offers only the 2026 and 2027 lists, and the short address published for the 2025 list (https://www.uhc.com/xtndruglist2025) answered “not found” on December 12, 2026; so the 2025 months carry the 2026 entry back and count it as filled. Services with their fees: synthetic in every month. Prior-authorization list: each of its rules by itself. The drug\'s rule follows the drug list. The arthroscopy rule is mixed in December 2026, the month in which the collected edition takes effect, because the App\'s rule leaves out the age condition; that edition names no earlier date for the entry and earlier editions were not collected, so the months before carry the rule back as filled. The therapy rule is synthetic in every month.';

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const entryOf = p => [p.name, p.specialty, ...(p.address ? [p.address.street, p.address.town, p.address.state] : [])];
const isEntry = p => Boolean(PROVIDERS[p.provider_id]) && p.kind === PROVIDERS[p.provider_id].kind && same(entryOf(p), entryOf(PROVIDERS[p.provider_id]));
const isBrand = s => Boolean(s) && s.service_id === DRUG.service_id && s.description.startsWith(DRUG.brand + ' (' + DRUG.ingredient + ') ');
const termsOf = y => ({ deductible: y.deductible, oop_max: y.oop_max, coinsurance_pct: y.coinsurance_pct, copays: y.copays });
const ordered = t => ({ deductible: [t.deductible.individual_cents, t.deductible.family_cents], oop_max: [t.oop_max.individual_cents, t.oop_max.family_cents], coinsurance_pct: t.coinsurance_pct, copays: Object.entries(t.copays).sort() });
const ageOn = (member, day) => Number(day.slice(0, 4)) - Number(member.birth_date.slice(0, 4)) - (day.slice(5, 10) < member.birth_date.slice(5) ? 1 : 0);
function requestsOf(seed, id) {
  const member = x => seed.members.find(m => m.member_id === x.member_id);
  return [
    ...seed.claims.flatMap(c => c.lines.filter(l => l.service_id === id).map(l => ({ id: c.claim_id, member_id: c.member_id, age: ageOn(member(c), l.service_date) }))),
    ...seed.pas.filter(p => p.service_id === id).map(p => ({ id: p.pa_id, member_id: p.member_id, age: ageOn(member(p), p.submitted_at) })),
  ];
}
const label = {
  plan_terms: ([year, y]) => (TERMS[year] && same(ordered(termsOf(y)), ordered(TERMS[year])) ? 'real' : 'synthetic'),
  provider: p => (isEntry(p) ? 'mixed' : 'synthetic'),
  drug_list: s => (isBrand(s) && same(s.drug_list, DRUG.drug_list) ? 'real' : 'synthetic'),
  pa_rule: (id, seed) => {
    const rule = PA_RULES[id];
    if (!rule || !rule.source_ids.length) return 'synthetic';
    if (id === DRUG.service_id) return seed.services.some(s => label.drug_list(s) === 'real' && s.drug_list.marks.includes('PA')) ? 'real' : 'synthetic';
    return requestsOf(seed, id).every(r => r.age >= rule.from_age) ? 'mixed' : 'synthetic';
  },
};
const tally = list => Object.fromEntries(['real', 'mixed', 'filled', 'synthetic'].map(k => [k, list.filter(x => x === k).length]));

function kinds(full) {
  const PRIVATE = 'A member\'s own record: protected health information that a plan shows only in a signed-in member account, so none can be collected.';
  const rows = (kind, path, list, extra) => ({ kind, seed_path: path, public: false, records: list.length, ...tally(list.map(() => 'synthetic')), reason: PRIVATE, ...extra });
  const listed = full.services.filter(s => s.drug_list);
  return [
    { kind: 'plan_terms', seed_path: 'plan.years', public: true, records: Object.keys(full.plan.years).length, ...tally(Object.entries(full.plan.years).map(label.plan_terms)), source_ids: ['insurer-benefit-summaries', 'cms-exchange-puf'], kept: ['deductible', 'oop_max', 'coinsurance_pct', 'copays'], changed: ['plan.name'], reason: 'Plan terms taken from the CMS Exchange public use files, for a fictional plan; not CMS data. The plan is the App\'s own, so its name is invented.' },
    { kind: 'provider', seed_path: 'providers', public: true, records: full.providers.length, ...tally(full.providers.map(label.provider)), source_ids: ['provider-registry'], kept: ['name', 'specialty', 'address.street', 'address.town', 'address.state'], mapped: ['kind'], changed: [], synthetic_fields: ['in_network'], reason: 'Name, specialty, street, town and state are the registry entry\'s, as printed. kind is the App\'s own mapping from the registry\'s taxonomy. The registry does not say who is in a plan\'s network, and the App\'s plan is an invented one, so in_network is invented, as are the claims, denials and amounts beside these names: they say nothing about the real organisations. The insurer\'s own provider directory refused an automated request on December 12, 2026, and was not opened by hand.' },
    { kind: 'drug_list', seed_path: 'services[].drug_list', public: true, records: listed.length, ...tally(listed.map(label.drug_list)), source_ids: ['insurer-drug-list'], kept: ['brand', 'tier', 'marks'], changed: [], reason: 'Brand, tier and requirement marks as the list prints them; the brand opens the description of its service, where the App adds the ingredient in brackets.' },
    { kind: 'service', seed_path: 'services', public: true, records: full.services.length, ...tally(full.services.map(() => 'synthetic')), source_ids: [], reason: 'Plain descriptions and invented fees. Published rates exist for real contracts, such as Medicare\'s fee schedules, a hospital\'s price file or an insurer\'s negotiated-rate files. Larkfield\'s contracts are invented, so its fees are too, as the review of December 12, 2026 accepts. In svc-semaglutide-1 the brand is the drug list\'s; the 1 mg pen and the four-week supply are the App\'s own detail.' },
    { kind: 'pa_list', seed_path: 'plan.pa_services', public: true, records: full.plan.pa_services.length, ...tally(full.plan.pa_services.map(id => label.pa_rule(id, full))), source_ids: [...new Set(full.plan.pa_services.flatMap(id => (PA_RULES[id] || { source_ids: [] }).source_ids))], kept: [], changed: [], left_out: full.plan.pa_services.filter(id => label.pa_rule(id, full) === 'mixed').map(id => 'the age condition of ' + id), reason: 'Each rule is labelled by itself, in the table below.', rules: full.plan.pa_services.map(id => ({ service_id: id, label: label.pa_rule(id, full), ...PA_RULES[id] })) },
    rows('member', 'members', full.members),
    rows('coverage', 'coverage', full.coverage),
    rows('accumulator', 'accumulators', full.accumulators, { reason: 'Running totals of the household\'s own synthetic claims, computed by the App from the real plan terms.' }),
    rows('claim', 'claims', full.claims),
    rows('information_request', 'info_requests', full.info_requests),
    rows('eob', 'eobs', full.eobs, { reason: PRIVATE + ' Its amounts are computed by the App from the real plan terms and the synthetic fees.' }),
    rows('prior_authorization', 'pas', full.pas),
    rows('appeal', 'appeals', full.appeals),
    rows('appeal_window', 'windows', full.windows),
    rows('grant', 'grants', full.grants),
    rows('notice', 'notices', full.notices),
  ];
}
function months(full) {
  const providers = full.providers.map(label.provider), drugs = full.services.filter(s => s.drug_list).map(label.drug_list);
  const since = (list, day, month) => list.map(x => (x === 'synthetic' || month >= day.slice(0, 7) ? x : 'filled'));
  return lib.months().map(month => ({
    month,
    plan_terms: tally(Object.entries(full.plan.years).filter(([year]) => month.startsWith(year)).map(label.plan_terms)),
    provider: tally(since(providers, STEADY_BEFORE, month)),
    drug_list: tally(since(drugs, DRUG.effective, month)),
    service: tally(full.services.map(() => 'synthetic')),
    pa_list: tally(full.plan.pa_services.flatMap(id => since([label.pa_rule(id, full)], (PA_RULES[id] || {}).effective || '', month))),
  }));
}
function local() {
  const files = SOURCES.flatMap(s => s.files.filter(f => !f.one_of).map(f => ({ ...f, source_id: s.source_id })));
  return {
    raw_files: files.reduce((n, f) => n + (f.queries || 1), 0),
    bytes: files.reduce((n, f) => n + f.bytes, 0),
    collected: COLLECTED,
    records: { 'plan attribute rows': files.filter(f => f.name === 'Plan Attributes PUF').map(f => f.year + ': ' + f.rows), 'benefit rows': files.filter(f => f.name === 'Benefits and Cost Sharing PUF').map(f => f.year + ': ' + f.rows), 'registry rows': files.filter(f => f.queries).map(f => f.rows + ' (' + f.distinct_organisations + ' distinct active organisations)'), 'document pages': files.filter(f => f.pages).map(f => f.name + (f.name.includes(f.year) ? '' : ' ' + f.year) + ': ' + f.pages) },
    kept: 'The raw files stay on the contributor\'s machine; the package holds only the facts named here and the hashes.',
  };
}
function compute(full) {
  return { sources: SOURCES, kinds: kinds(full), month_rule: MONTH_RULE, months: months(full), selection: SELECTION, local_collection: local(), not_modelled: 'The collected documents also print drug copays by tier, an urgent care copay, preventive care at no charge and yearly visit limits. The App has no field for them: it prices no pharmacy claim, has no urgent care or preventive service, and does not count visits. The household\'s claims stay within the limit of ' + VISIT_LIMIT + ' physical therapy visits a member a year that both summaries print.' };
}

module.exports = { SOURCES, TERMS, REGISTRY, STEADY_BEFORE, PROVIDERS, DRUG, PUBLISHED_NAMES, isEntry, isBrand, PA_RULES, VISIT_LIMIT, COLLECTED, MONTH_RULE, SELECTION, requestsOf, kinds, months, compute };
