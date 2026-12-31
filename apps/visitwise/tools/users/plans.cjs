'use strict';
// The one place where the accounts' insurance meets the catalog's plans. A persona says what kind of plan it has ("aetna",
// "market", "dental"); this table says which catalog plan that is in its city. When the catalog's plans change, only WISH
// changes, and `node tools/users/build.cjs` makes every account again.
//
// WISH: for each key the plans to try in order, as patterns on the plan's id. The first plan that enough clinicians of the
// city take is used (MIN_TAKERS; a dental or vision plan needs MIN_DENTAL). A key without one falls back to `else`; a dental or
// vision key without one is dropped, and the visit is paid by the medical plan where the clinician takes it, or by the patient.
const MIN_TAKERS = 90, MIN_DENTAL = 12;
const BLUE = [/^blue-shield-ca-exclusive-ppo/, /^blue-choice-preferred-ppo/, /^personal-choice-ppo/, /^blue-advantage-hmo/, /^bcbsaz/, /^anthem-individual/];
const WISH = {
  // Through an employer
  aetna: {try: [/^aetna-ppo/], group: 'GRP'}, cigna: {try: [/^cigna-ppo/], else: 'aetna', group: 'C'}, uhc: {try: [/^unitedhealthcare-ppo/], else: 'aetna', group: 'U'},
  blue: {try: BLUE, else: 'aetna', group: 'BX'}, hmo: {try: [/^sharp-premier/, /^blue-shield-ca-trio/, /^keystone-hmo/, /^emblemhealth/, /^blue-precision/, /^community-first/, /^kaiser/, /^blue-advantage/, /^bcbsaz/], else: 'blue', group: 'H'},
  student: {try: [/^aetna-ppo/], group: 'SHP'},
  // Bought on the marketplace, or public
  market: {try: [/^healthfirst-leaf/, /^la-care-covered/, /^ambetter-superior/, /^ambetter-arizona/, /^ambetter-illinois/, /^oscar-individual/, /^valley-health-plan/, /^anthem-pathway/], else: 'blue', group: null},
  market2: {try: [/^ambetter-fidelis/, /^anthem-pathway/, /^oscar-individual/, /^jefferson-health-plans-ppo/, /^blue-advantage/, /^blue-precision/], else: 'market', group: null},
  medicaid: {try: [/medicaid/, /^medi-cal/], else: 'market', group: null},
  medicare: {try: [/^original-medicare/], group: null},
  advantage: {try: [/^independence-medicare-ppo/, /^anthem-medicare-ppo/, /^az-bluejourney/, /^blue-cross-medicare-ppo/, /^aetna-medicare/, /^(?!original).*medicare/], else: 'medicare', group: null},
  advantage2: {try: [/^healthfirst-signature-ppo/, /^jefferson-flex/, /^wellpoint-medicare-advantage$/, /^molina-medicare/, /^blue-shield-65/, /^aetna-medicare/, /^anthem-medicare-hmo/], else: 'advantage', group: null},
  dual: {try: [/dual-care/, /^keystone-first-vip/, /^villagecaremax/], least: 20, else: 'advantage', group: null},
  // Teeth and eyes
  dental: {kind: 'dental', try: [/^delta-dental/, /./], group: 'D'}, dental2: {kind: 'dental', try: [/^dentalguard/, /./], group: 'G'},
  dental3: {kind: 'dental', try: [/^cigna-dental/, /./], group: 'C'}, dental4: {kind: 'dental', try: [/^humana-dental/, /./], group: null},
  vision: {kind: 'vision', try: [/^vsp/, /./], group: 'V'}, vision2: {kind: 'vision', try: [/^eyemed/, /./], group: 'E'}
};

// key -> catalog plan id (or null) for one city. `providers` are the city's clinicians.
function planTable(index, providers) {
  const takers = new Map(), table = {};
  for (const p of providers) for (const a of p.accepted_plans) takers.set(a.plan_id, (takers.get(a.plan_id) || 0) + 1);
  const find = key => {
    const w = WISH[key], kind = w.kind || 'medical', least = w.least || (kind === 'medical' ? MIN_TAKERS : MIN_DENTAL);
    for (const words of w.try) {
      const fit = index.plans.filter(p => (p.kind || 'medical') === kind && words.test(p.id) && (takers.get(p.id) || 0) >= least).sort((a, b) => takers.get(b.id) - takers.get(a.id) || (a.id < b.id ? -1 : 1));
      if (fit.length) return fit[0].id;
    }
    if (w.else) return find(w.else);
    if (w.kind) return null;
    throw Error('No plan of the catalog fits "' + key + '"');
  };
  for (const key of Object.keys(WISH)) table[key] = find(key);
  return table;
}
module.exports = {WISH, planTable};
if (require.main === module) {
  const store = require('../../src/data.cjs').get().store;
  for (const m of store.metros.keys()) console.log(m, JSON.stringify(planTable(store.index, [...store.part(m).providers.values()])));
}
