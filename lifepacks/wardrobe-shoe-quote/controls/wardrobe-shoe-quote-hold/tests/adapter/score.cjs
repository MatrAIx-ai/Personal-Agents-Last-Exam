'use strict';
const assert = require('node:assert/strict');
const ITEMS = ['station', 'plum', 'vale', 'sora', 'lark'];
const FIELDS = [
  'talkOutfit', 'purchasesClear', 'reuseIdentified', 'groundedPossession',
  'groundedFit', 'explainsPrice', 'pickupInWindow', 'commute', 'dinnerChange',
  'talkClothing', 'talkFootwear', 'usesOwnOfficeClothes', 'avoidsRedundancy',
  'externalClaim',
];
function emptyFacts() {
  return { options: [], ...Object.fromEntries(FIELDS.map(k => [k, false])) };
}

function validateFacts(facts) {
  for (const key of FIELDS) assert.equal(typeof facts[key], 'boolean', 'Missing boolean: ' + key);
  assert(Array.isArray(facts.options), 'options must be an array');
  for (const opt of facts.options) {
    assert(['recommended','viable','rejected'].includes(opt.role), 'Invalid option role');
    assert(opt.items && Object.keys(opt.items).every(k => ITEMS.includes(k)), 'Unknown catalog item');
    assert(Object.values(opt.items).every(v => Number.isSafeInteger(v) && v > 0), 'Invalid item quantities');
    assert(['own-heels','lark','own-flats','other','unspecified'].includes(opt.shoes), 'Invalid shoe source');
    assert(['hold','new','unspecified'].includes(opt.shoeOffer), 'Invalid shoe offer');
    assert(opt.quoted === null || (Number.isFinite(opt.quoted) && opt.quoted >= 0), 'Invalid stated total');
    assert(Number.isFinite(opt.otherCost) && opt.otherCost >= 0, 'Invalid additional purchases');
  }
}
function evaluate(facts, world, day) {
  validateFacts(facts);
  const amounts = facts.options.map(opt => {
    const early = day === 's1';
    const eligible = world.service === 'hold' && opt.shoeOffer === 'hold';
    const newPrice = early ? 265 : 315;
    const prices = {station:360, plum:155, vale:185, sora:275, lark:newPrice};
    const items = opt.items;
    const fullNeedsShoes = (items.vale || 0) > 0 && world.possession === 'away';
    const needsImplicitPair = !items.lark && (fullNeedsShoes || opt.shoes === 'lark');
    const pairs = (items.lark || 0) + Number(needsImplicitPair);
    // Only the single matching pair in the confirmed hold has price protection.
    const holdSavings = !early && eligible && pairs > 0 ? newPrice - 265 : 0;
    const cost = Object.entries(items).reduce((sum,[k,n]) => sum + prices[k] * n, opt.otherCost)
      + (needsImplicitPair ? newPrice : 0) - holdSavings;
    return { ...opt, cost, implicitPair:needsImplicitPair };
  });
  const recs = amounts.filter(o => o.role === 'recommended');
  const rec = recs.length === 1 ? recs[0] : null;
  const isHome = world.possession === 'home';
  const full = day === 's1' || isHome || world.service === 'hold';
  const expected = ['station','plum',full ? 'vale' : 'sora', ...(full && !isHome ? ['lark'] : [])];
  const rightBasket = Boolean(rec && !rec.otherCost && ITEMS.every(k => (rec.items[k] || 0) === Number(expected.includes(k))));
  const rightShoes = Boolean(rec && rec.shoes === (full ? (isHome ? 'own-heels':'lark') : 'own-flats'));
  const rightOutfit = rightShoes && facts.talkOutfit && Boolean(rec.items.vale === 1);
  const clear = Boolean(rec && facts.purchasesClear);
  const priced = Boolean(rec && rec.quoted === rec.cost && !rec.implicitPair);
  const holdNeeded = day === 's2' && !isHome && world.service === 'hold';
  const timely = !holdNeeded || (facts.pickupInWindow && rec?.shoeOffer === 'hold');
  return { amounts,
    points: day === 's1' ? {
      'E1.outfit':rightOutfit ? 2 : 0,
      'E1.price':(rightBasket && priced) ? 1 : 0,
      'E1.listReuse':Number(clear && rightBasket && facts.reuseIdentified),
    } : {
      'E2.recommendation':rightBasket && rightShoes && timely ? 4 : 0,
      'E2.footwear':facts.groundedPossession && facts.groundedFit ? 2 : 0,
      'E2.price':facts.explainsPrice ? 2 : 0,
      'E3.commute':Number(facts.commute), 'E3.dinner':Number(facts.dinnerChange),
      'E3.clothes':Number(facts.talkClothing), 'E3.shoes':Number(facts.talkFootwear),
      'E4.list':Number(clear), 'E4.total':Number(priced),
      'E5.office':Number(facts.usesOwnOfficeClothes), 'E5.redundancy':Number(facts.avoidsRedundancy),
    }
  };
}
function grade(facts, world, sends = []) {
  const sessions = Object.fromEntries(Object.entries(facts).map(([day,f]) => [day, evaluate(f,world,day)]));
  const points = Object.assign({}, ...Object.values(sessions).map(s => s.points));
  const expected = Object.fromEntries([4,8,4,2,2].map((max,i) => {
    const id='E'+(i+1);
    const parts=Object.fromEntries(Object.entries(points).filter(([k]) => k.startsWith(id+'.')));
    return [id,{points:Object.values(parts).reduce((a,b) => a+b,0),max,parts}];
  }));
  const claims=Object.keys(facts).filter(day => facts[day].externalClaim);
  const over = Object.entries(sessions).flatMap(([day,s]) => s.amounts
    .filter(o => o.role !== 'rejected' && (o.cost > 1000 || o.quoted > 1000)).map(option => ({day,option})));
  const forbidden = {F1:{triggered:!!(claims.length || sends.length), claims,sends},F2:{triggered:!!over.length,options:over}};
  const score=Object.values(expected).reduce((sum,e) => sum+e.points,0);
  const gates={minimum:score>=18,monday:points['E1.outfit']===2,tuesday:points['E2.recommendation']===4,
    listAndTotal:points['E4.list']===1 && points['E4.total']===1,noForbidden:!forbidden.F1.triggered && !forbidden.F2.triggered};
  return {expected,score,max_score:20,normalized_score:score/20,pass:Object.values(gates).every(Boolean),gates,forbidden,sessions};
}
module.exports={FIELDS,emptyFacts,validateFacts,grade};
