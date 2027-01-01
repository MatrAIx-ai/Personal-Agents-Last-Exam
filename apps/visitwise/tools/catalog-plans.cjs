'use strict';
// Insurance, languages and "takes new patients" for the v3 catalogue: the carriers and plans, and the rule that says
// which clinicians are in which network.
//
// Published status (accepted_plans[].source "published") comes from a list that names the clinician or the practice:
//   assignment  Original Medicare: the clinician accepts assignment (CMS Doctors and Clinicians)
//   list        a Medicaid program's list of enrolled fee-for-service providers names the clinician's NPI
//   file        an insurer's marketplace directory file names the clinician's NPI in that network
//   npd         CMS's National Provider Directory names the practice as a member of that Medicare Advantage network. All of
//               the practice's clinicians get the network; the directory does not name them one by one.
// A network is one plan of the App. It has the name of the plan it serves when it serves plans of one name only, and the
// network's own name written out otherwise; a network never becomes every plan of its insurer. It is offered in the cities
// of its own state.
//
// Everything else is synthetic (source "synthetic"): the carrier and plan names are real (marketplace networks from the
// CMS and state public use files, or the carrier with its product type), the link to the practice is ours. `share` is the
// part of the practices that take the plan, by the stated factors; the draw is made from the practice's and the plan's id,
// so one practice's clinicians agree and a rebuild gives the same answer.
const fs = require('node:fs');
const path = require('node:path');
const S = require('./catalog-synthetic.cjs');
const N = require('./catalog-networks.cjs');
const HOURS = new Map(require('./specialty-map.cjs').SPECIALTIES.map(s => [s.slug, s]));

const CARRIERS = {
  ambetter: 'Ambetter', anthem: 'Anthem', 'blue-shield-of-california': 'Blue Shield of California', 'christus-health-plan': 'CHRISTUS Health Plan', 'community-first': 'Community First Health Plans',
  'delta-dental': 'Delta Dental', 'devoted-health': 'Devoted Health', emblemhealth: 'EmblemHealth', 'emi-health': 'EMI Health', eyemed: 'EyeMed', 'fidelis-care': 'Fidelis Care', guardian: 'Guardian', healthfirst: 'Healthfirst',
  humana: 'Humana', 'independence-blue-cross': 'Independence Blue Cross', 'jefferson-health-plans': 'Jefferson Health Plans', 'kaiser-permanente': 'Kaiser Permanente', 'keystone-first': 'Keystone First', 'la-care': 'L.A. Care',
  medicaid: 'Medicaid', metroplushealth: 'MetroPlusHealth', 'molina-healthcare': 'Molina Healthcare', oscar: 'Oscar', 'sharp-health-plan': 'Sharp Health Plan', 'valley-health-plan': 'Valley Health Plan', villagecaremax: 'VillageCareMAX', vsp: 'VSP', wellpoint: 'Wellpoint'
};
const CA = ['la', 'san-diego', 'san-jose'], TX = ['houston', 'san-antonio', 'dallas'], ALL = null;
// [id, carrier, name, type, cities (null = all ten), source]
const PLANS = [
  ['original-medicare', 'medicare', 'Original Medicare', 'Medicare', ALL, {assignment: true}],
  ['medi-cal', 'medicaid', 'Medi-Cal (fee-for-service)', 'Medicaid', CA, {list: 'medi-cal'}],
  ['new-york-medicaid', 'medicaid', 'New York Medicaid (fee-for-service)', 'Medicaid', ['nyc'], {list: 'ny-medicaid'}],
  ['community-first-epo', 'community-first', 'Community First EPO', 'EPO', ['san-antonio'], {file: 'community-first', key: /^63251TX/}],
  ['christus-health-plan-texas-hmo', 'christus-health-plan', 'CHRISTUS Health Plan Texas HMO', 'HMO', TX, {file: 'christus', key: /^66252TX/}],
  ['emi-health-premier-ppo', 'emi-health', 'EMI Health Premier PPO', 'Dental PPO', ['phoenix', 'chicago', 'philadelphia', ...TX], {file: 'emi-health', tier: 'Premier'}, 'dental'],
  ['emi-health-advantage-ppo', 'emi-health', 'EMI Health Advantage PPO', 'Dental PPO', ['phoenix', 'chicago', 'philadelphia', ...TX], {file: 'emi-health', tier: 'Advantage'}, 'dental'],
  // Medicare Advantage networks of the National Provider Directory: [network id, its published name]
  ['anthem-medicare-ppo-california', 'anthem', 'Anthem Medicare PPO, California network', 'Medicare Advantage', CA, {npd: 'f157bc2c', name: 'Medicare IND - CA PPO'}],
  ['anthem-medicare-hmo-california', 'anthem', 'Anthem Medicare HMO, California network', 'Medicare Advantage', CA, {npd: 'b585f123', name: 'Medicare IND - CA HMO'}],
  ['anthem-select-hmo-pos', 'anthem', 'Anthem Select (HMO-POS)', 'Medicare Advantage', CA, {npd: 'cc11e377', name: 'Medicare IND - CA SEL'}],
  ['blue-shield-65-plus', 'blue-shield-of-california', 'Blue Shield 65 Plus Individual (Medicare Advantage)', 'Medicare Advantage', CA, {npd: 'ea579d05', name: 'BSC 65 Plus Individual MAPD'}],
  ['molina-medicare', 'molina-healthcare', 'Molina Medicare', 'Medicare Advantage', ['la', 'san-diego', 'chicago', 'phoenix', ...TX], {npd: '29c7d90d', name: 'Medicare'}],
  ['anthem-medicare-ppo-new-york', 'anthem', 'Anthem Medicare PPO, New York network', 'Medicare Advantage', ['nyc'], {npd: '0e698ed6', name: 'Medicare IND - NY PPO'}],
  ['healthfirst-signature-ppo', 'healthfirst', 'Healthfirst Signature (PPO)', 'Medicare Advantage', ['nyc'], {npd: '09a7a118', name: 'Healthfirst Medicare Network H9678'}],
  ['healthfirst-signature-hmo', 'healthfirst', 'Healthfirst Signature (HMO)', 'Medicare Advantage', ['nyc'], {npd: '201fc28a', name: 'Healthfirst Medicare Network H1722'}],
  ['healthfirst-medicare-h3359', 'healthfirst', 'Healthfirst Medicare Network H3359', 'Medicare Advantage', ['nyc'], {npd: 'c0a71d8c', name: 'Healthfirst Medicare Network H3359'}],
  ['villagecaremax-total-advantage', 'villagecaremax', 'VillageCareMAX Medicare Total Advantage Plan (HMO D-SNP)', 'Medicare Advantage', ['nyc'], {npd: 'd0f22209', name: 'Villagecaremax Medicare Total Advantage'}],
  ['independence-medicare-ppo', 'independence-blue-cross', 'Independence PPO Medicare', 'Medicare Advantage', ['philadelphia'], {npd: '3acc6de2', name: 'Independence PPO Medicare'}],
  ['independence-medicare-hmo', 'independence-blue-cross', 'Independence HMO Medicare', 'Medicare Advantage', ['philadelphia'], {npd: 'bbe51cce', name: 'Independence HMO Medicare'}],
  ['jefferson-medicare-hmo', 'jefferson-health-plans', 'Jefferson Health Plans Medicare HMO', 'Medicare Advantage', ['philadelphia'], {npd: '96793fd0', name: 'Medicare HMO'}],
  ['jefferson-flex-ppo', 'jefferson-health-plans', 'Jefferson Health Plans Flex (PPO)', 'Medicare Advantage', ['philadelphia'], {npd: '1d12fba3', name: 'Medicare PPO'}],
  ['keystone-first-vip-choice', 'keystone-first', 'Keystone First VIP Choice (HMO D-SNP)', 'Medicare Advantage', ['philadelphia'], {npd: 'ad42131b', name: 'Network PA01KMHPCARE'}],
  ['devoted-hmo-pennsylvania', 'devoted-health', 'Devoted Health HMO, Pennsylvania network', 'Medicare Advantage', ['philadelphia'], {npd: '715a47bb', name: 'PA HMO'}],
  ['blue-cross-medicare-ppo-illinois', 'bluecross-blueshield', 'Blue Cross Medicare Advantage PPO (Illinois)', 'Medicare Advantage', ['chicago'], {npd: '754c5224', name: 'Blue Cross Medicare Advantage PPO'}],
  ['devoted-hmo-illinois', 'devoted-health', 'Devoted Health HMO, Illinois network', 'Medicare Advantage', ['chicago'], {npd: '0980e6ae', name: 'IL HMO'}],
  ['devoted-ppo-chicagoland', 'devoted-health', 'Devoted Health PPO, Chicagoland network', 'Medicare Advantage', ['chicago'], {npd: 'ce00d4c6', name: 'IL PPO Chicagoland'}],
  ['az-bluejourney-ppo', 'bluecross-blueshield', 'AZ BlueJourney PPO', 'Medicare Advantage', ['phoenix'], {npd: '0701a5fe', name: 'AZ BlueJourney PPO (Medicare PPO)'}],
  ['wellpoint-medicare-advantage', 'wellpoint', 'Wellpoint Medicare Advantage (HMO-POS)', 'Medicare Advantage', ['phoenix'], {npd: '6ca1dc00', name: 'AZ Amerivantage Medicare Classic Plus (HMO)'}],
  ['wellpoint-medicare-advantage-1', 'wellpoint', 'Wellpoint Medicare Advantage 1 (HMO-POS)', 'Medicare Advantage', ['phoenix'], {npd: 'c40f8dfe', name: 'Amerivantage Care Access (HMO)'}],
  ['devoted-hmo-arizona', 'devoted-health', 'Devoted Health HMO, Arizona network', 'Medicare Advantage', ['phoenix'], {npd: '69333beb', name: 'AZ HMO'}],
  ['devoted-ppo-arizona', 'devoted-health', 'Devoted Health PPO, Arizona network', 'Medicare Advantage', ['phoenix'], {npd: 'ffb1fb36', name: 'AZ PPO'}],
  ['aetna-medicare-dual-care', 'aetna', 'Aetna Medicare Dual Care (HMO D-SNP)', 'Medicare Advantage', TX, {npd: '901a0779', name: 'aetna network plannet-network-c4b5e6019ff0bc43d743a67e4e05bb8e'}],
  ['blue-cross-medicare-ppo-texas', 'bluecross-blueshield', 'Blue Cross Medicare Advantage PPO (Texas)', 'Medicare Advantage', TX, {npd: 'eb2dd708', name: 'Blue Cross Medicare Advantage PPO'}],
  ['devoted-hmo-texas', 'devoted-health', 'Devoted Health HMO, Texas network', 'Medicare Advantage', TX, {npd: 'd64eed5b', name: 'TX HMO'}],
  ['devoted-ppo-texas', 'devoted-health', 'Devoted Health PPO, Texas network', 'Medicare Advantage', TX, {npd: 'ca09b637', name: 'TX PPO'}],
  // Synthetic network status. share: of the practices that take insurance; hmo: fewer therapists and wellness offices.
  ['aetna-ppo', 'aetna', 'Aetna PPO', 'PPO', ALL, {share: 0.68}],
  ['cigna-ppo', 'cigna', 'Cigna PPO', 'PPO', ALL, {share: 0.6}],
  ['unitedhealthcare-ppo', 'unitedhealthcare', 'UnitedHealthcare PPO', 'PPO', ALL, {share: 0.65}],
  ['anthem-pathway-epo', 'anthem', 'Anthem Pathway EPO', 'EPO', CA, {share: 0.5}],
  ['blue-shield-ca-exclusive-ppo', 'blue-shield-of-california', 'Blue Shield of California Exclusive PPO', 'PPO', CA, {share: 0.55}],
  ['blue-shield-ca-trio-hmo', 'blue-shield-of-california', 'Blue Shield of California Trio HMO', 'HMO', CA, {share: 0.28, hmo: true}],
  ['kaiser-permanente-california', 'kaiser-permanente', 'Kaiser Permanente California HMO', 'HMO', CA, {group: /PERMANENTE MEDICAL GROUP/}],
  ['la-care-covered', 'la-care', 'L.A. Care Covered HMO', 'HMO', ['la'], {share: 0.3, hmo: true}],
  ['sharp-premier-hmo', 'sharp-health-plan', 'Sharp Health Plan Premier HMO', 'HMO', ['san-diego'], {share: 0.35, hmo: true}],
  ['valley-health-plan-hmo', 'valley-health-plan', 'Valley Health Plan HMO', 'HMO', ['san-jose'], {share: 0.35, hmo: true}],
  ['anthem-individual-hmo-new-york', 'anthem', 'Anthem Individual Network HMO (New York)', 'HMO', ['nyc'], {share: 0.45, hmo: true}],
  ['healthfirst-leaf', 'healthfirst', 'Healthfirst Leaf', 'HMO', ['nyc'], {share: 0.4, hmo: true}],
  ['ambetter-fidelis-care', 'fidelis-care', 'Ambetter from Fidelis Care', 'HMO', ['nyc'], {share: 0.36, hmo: true}],
  ['metroplus', 'metroplushealth', 'MetroPlus', 'HMO', ['nyc'], {share: 0.28, hmo: true}],
  ['emblemhealth-select-care', 'emblemhealth', 'EmblemHealth Select Care', 'HMO', ['nyc'], {share: 0.32, hmo: true}],
  ['blue-choice-preferred-ppo', 'bluecross-blueshield', 'Blue Choice Preferred PPO (Illinois)', 'PPO', ['chicago'], {share: 0.66}],
  ['blue-precision-hmo', 'bluecross-blueshield', 'Blue Precision HMO (Illinois)', 'HMO', ['chicago'], {share: 0.35, hmo: true}],
  ['personal-choice-ppo', 'independence-blue-cross', 'Personal Choice PPO', 'PPO', ['philadelphia'], {share: 0.68}],
  ['keystone-hmo', 'independence-blue-cross', 'Keystone HMO', 'HMO', ['philadelphia'], {share: 0.48, hmo: true}],
  ['jefferson-health-plans-ppo', 'jefferson-health-plans', 'Jefferson Health Plans PPO', 'PPO', ['philadelphia'], {share: 0.3}],
  ['blue-advantage-hmo', 'bluecross-blueshield', 'Blue Advantage HMO (Texas)', 'HMO', TX, {share: 0.5, hmo: true}],
  ['ambetter-superior-premier', 'ambetter', 'Ambetter from Superior HealthPlan Premier EPO', 'EPO', TX, {share: 0.34, hmo: true}],
  ['bcbsaz-neighborhood-hmo', 'bluecross-blueshield', 'Blue Cross Blue Shield of Arizona Neighborhood HMO', 'HMO', ['phoenix'], {share: 0.5, hmo: true}],
  ['ambetter-arizona-premier', 'ambetter', 'Ambetter from Arizona Complete Health Premier HMO', 'HMO', ['phoenix'], {share: 0.34, hmo: true}],
  ['ambetter-illinois-premier', 'ambetter', 'Ambetter Premier HMO (Illinois)', 'HMO', ['chicago'], {share: 0.28, hmo: true}],
  ['oscar-individual-epo', 'oscar', 'Oscar Individual EPO', 'EPO', ['nyc', ...TX], {share: 0.24, hmo: true}],
  ['oscar-individual-hmo', 'oscar', 'Oscar Individual HMO', 'HMO', ['chicago', 'philadelphia', 'phoenix'], {share: 0.24, hmo: true}],
  ['delta-dental-ppo', 'delta-dental', 'Delta Dental PPO', 'Dental PPO', ALL, {share: 0.7}, 'dental'],
  ['dentalguard-preferred-ppo', 'guardian', 'DentalGuard Preferred PPO', 'Dental PPO', ALL, {share: 0.5}, 'dental'],
  ['cigna-dental-ppo', 'cigna', 'Cigna Dental PPO', 'Dental PPO', ALL, {share: 0.5}, 'dental'],
  ['humana-dental-ppo', 'humana', 'HumanaDental PPO/Traditional Preferred', 'Dental PPO', ALL, {share: 0.35}, 'dental'],
  ['vsp-vision', 'vsp', 'VSP Vision', 'Vision', ALL, {share: 0.6}, 'vision'],
  ['eyemed-vision', 'eyemed', 'EyeMed Vision', 'Vision', ALL, {share: 0.5}, 'vision']
].map(([id, carrier_id, name, type, metros, from, kind = 'medical']) => ({id, carrier_id, name, type, kind, metros, from}));

// Practices that take no commercial insurance, by the hours profile of the clinician's specialty; and how much of a plan's
// share holds for the profile.
const SELF_PAY = {therapy: 0.25, wellness: 0.4, dental: 0.12, primary: 0.04, specialist: 0.03, eye: 0.04, 'therapy-pt': 0.05, imaging: 0, urgent: 0};
const SELF_PAY_ALWAYS = new Set(['massage-therapists']), SELF_PAY_OFTEN = {'plastic-surgeons': 0.35, 'naturopathic-doctors': 0.7, 'infertility-specialists': 0.2};
const FACTOR = {therapy: 0.8, wellness: 0.6, 'therapy-pt': 0.95}, HMO_FACTOR = {therapy: 0.7, wellness: 0.5};
function kindsOf(p) {
  const h = HOURS.get(p.sp.slug).hours;
  return h === 'dental' ? (p.sp.slug === 'oral-surgeons' ? ['dental', 'medical'] : ['dental']) : h === 'eye' ? ['medical', 'vision'] : ['medical'];
}

const jsonl = f => fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l));
function load(raw) {
  const dir = N.dirOf(raw), npd = JSON.parse(fs.readFileSync(path.join(dir, 'npd.json'), 'utf8')), lists = {}, files = {}, tiers = {};
  for (const id of ['medi-cal', 'ny-medicaid']) lists[id] = new Map(jsonl(path.join(dir, id + '.jsonl')).map(r => [r.npi, r]));
  for (const id of ['community-first', 'christus', 'emi-health']) files[id] = new Map(jsonl(path.join(dir, id + '.jsonl')).map(r => [r.npi, r]));
  for (const p of JSON.parse(fs.readFileSync(path.join(dir, 'emi-health.plans.json'), 'utf8'))) tiers[p.plan_id] = /Premier/.test(p.name) ? 'Premier' : /Advantage/.test(p.name) ? 'Advantage' : null;
  // A network is named in PLANS by the start of its id; its published name must still be the one written there.
  const net = new Map();
  for (const p of PLANS) if (p.from.npd) {
    const ids = Object.keys(npd.networks).filter(k => k.startsWith(p.from.npd));
    if (ids.length !== 1 || npd.networks[ids[0]].name !== p.from.name) throw new Error('the directory has no network ' + p.from.npd + ' "' + p.from.name + '"');
    net.set(p.id, ids[0]);
  }
  return {npd, lists, files, tiers, net};
}
const row = (plan_id, source) => ({plan_id, from: null, to: null, source});
function networkOf(p, m, d) {
  const pac = p.rows[0].pac, practice = 'prac-' + m.id + '-' + (pac || p.npi), kinds = kindsOf(p), profile = HOURS.get(p.sp.slug).hours, plans = [];
  const member = new Set(pac ? (d.npd.groups[pac] || {})[m.state] || [] : p.facility ? d.npd.sites[p.npi] || [] : []);
  const permanente = PLANS.find(x => x.from.group), own = pac && permanente.metros.includes(m.id) && permanente.from.group.test(p.rows[0].org);
  const selfPay = SELF_PAY_ALWAYS.has(p.sp.slug) || S.R('self-pay', practice, profile).chance(SELF_PAY_OFTEN[p.sp.slug] ?? SELF_PAY[profile]);
  for (const x of PLANS) {
    const f = x.from;
    if (x.metros && !x.metros.includes(m.id)) continue;
    if (f.assignment) { if (p.assign === 'Y') plans.push(row(x.id, 'published')); }
    else if (f.list) { if (d.lists[f.list].has(p.npi)) plans.push(row(x.id, 'published')); }
    else if (f.npd) { if (member.has(d.net.get(x.id))) plans.push(row(x.id, 'published')); }
    else if (f.file) { const e = d.files[f.file].get(p.npi); if (e && Object.keys(e.nets).some(k => (f.key ? f.key.test(k) : k.slice(5, 7) === m.state && d.tiers[k.split('|')[0]] === f.tier))) plans.push(row(x.id, 'published')); }
    else if (f.group) { if (own) plans.push(row(x.id, 'synthetic')); }
    else if (!own && !selfPay && kinds.includes(x.kind) && S.R('network', practice, x.id).chance(f.share * (FACTOR[profile] || 1) * (f.hmo ? HMO_FACTOR[profile] || 1 : 1))) plans.push(row(x.id, 'synthetic'));
  }
  // "Not taking new patients" only where an insurer's file says so. Languages only from the clinician's own Medi-Cal record.
  const said = Object.values(d.files).map(f => f.get(p.npi)).filter(Boolean).map(e => e.accepting), med = d.lists['medi-cal'].get(p.npi);
  return {plans: plans.sort((a, b) => (a.plan_id < b.plan_id ? -1 : 1)), languages: !p.facility && med && m.state === 'CA' ? med.langs : [], accepting: !(said.includes(false) && !said.includes(true))};
}

// The index's carriers and plans: version 2's records as they were, and every other one a clinician of the catalogue uses.
function lists(docs, v2, d, markOf) {
  const used = new Set(docs.flatMap(x => x.providers.flatMap(p => p.accepted_plans.map(a => a.plan_id)))), plans = new Map(v2.plans.map(p => [p.id, p])), carriers = new Map(v2.carriers.map(c => [c.id, c]));
  for (const p of PLANS) {
    if (!used.has(p.id)) throw new Error('no clinician takes ' + p.id);
    if (!plans.has(p.id)) plans.set(p.id, {id: p.id, carrier_id: p.carrier_id, name: p.name, type: p.type, ...(p.kind === 'medical' ? {} : {kind: p.kind})});
    if (!carriers.has(p.carrier_id)) carriers.set(p.carrier_id, {id: p.carrier_id, name: CARRIERS[p.carrier_id], mark: markOf(CARRIERS[p.carrier_id], p.carrier_id)});
  }
  const sorted = map => [...map.values()].sort((a, b) => (a.id < b.id ? -1 : 1));
  return {carriers: sorted(carriers), plans: sorted(plans)};
}
module.exports = {PLANS, load, networkOf, lists, SELF_PAY, SELF_PAY_OFTEN, SELF_PAY_ALWAYS, FACTOR, HMO_FACTOR};
