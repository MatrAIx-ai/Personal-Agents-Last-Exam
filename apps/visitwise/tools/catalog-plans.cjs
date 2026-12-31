'use strict';
// Insurance, languages and "takes new patients" for the v3 catalogue. (Sample: Original Medicare from CMS, and one
// synthetic plan so that a visit can be booked; the insurers' directory files follow.)
const S = require('./catalog-synthetic.cjs');
const MEDICARE = {id: 'original-medicare', carrier_id: 'medicare', name: 'Original Medicare', type: 'Medicare'};
const load = () => null;
function networkOf(p) {
  const plans = [], rng = S.R('network', p.npi);
  if (p.assign === 'Y') plans.push({plan_id: MEDICARE.id, from: null, to: null, source: 'published'});
  if (rng.chance(0.75)) plans.push({plan_id: 'aetna-ppo', from: null, to: null, source: 'synthetic'});
  return {plans, languages: [], accepting: rng.chance(0.92)};
}
const lists = (docs, v2) => ({carriers: v2.carriers, plans: [...v2.plans, MEDICARE]});
module.exports = {load, networkOf, lists};
