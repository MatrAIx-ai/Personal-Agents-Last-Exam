'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {sample}=require('../scripts/menu-sample.cjs');
const {build,normalize,report}=require('../scripts/menu-import.cjs');
const {validateBasket}=require('../gui/public/basket.js');
const shopOf=seed=>seed.data.packages[0].versions[0].definition.shop;
const cost=(seed,postcode='EC2M 0AA',date='09',minutes=720,item_id='wrap')=>{
 const slot=seed.data.windows.find(w=>w.id==='import-2026-06-'+date+'-'+minutes);
 return validateBasket(shopOf(seed),{postcode,basket:[{item_id,quantity:5}]},slot.start).total;
};
test('offline replay is independent of capture order and retains source links',()=>{
 const input=sample(),out=build(input),c=out.coverage;
 assert.equal(c.planned,58);
 assert.deepEqual(c.states,{menu:42,closed:7,cutoff:7,refused:2});
 assert.equal(c.products,45);assert.equal(c.sold_out,8);
 assert.equal(c.duplicates,1);assert.equal(c.media['banner.unknown'],42);
 assert.deepEqual(c.observation_months,{'2026-06':59});
 assert.deepEqual(c.identifying_fields,[]);
 assert.match(report(c),/synthetic replay/);
 const history=out.normalized.pages.find(p=>p.history.length===2).history;
 assert.equal(history[1].sources[0].id,'sample-revisit');
 assert.match(history[1].sources[0].input_sha256,/^[a-f0-9]{64}$/);
 assert.equal(out.seed.data.windows.length,6);
 input.captures.reverse();assert.deepEqual(build(input),out);
});
test('price versions do not cross the replay clock, postcode, date or service time',()=>{
 const input=sample(),early=build(input,'2026-06-08T09:30:00Z'),late=build(input);
 assert.equal(early.coverage.excluded_future,1);assert.equal(early.coverage.changes.length,0);
 assert.equal(cost(early.seed),4330);assert.equal(cost(late.seed),4485);
 assert.equal(cost(late.seed,'ec2m0ab'),4550);
 assert.equal(cost(late.seed,'EC2M 0AA','10'),4330);
 assert.throws(()=>cost(late.seed,'EC2M 0AA','09',540),{code:'unavailable'});
 assert.throws(()=>cost(late.seed,'EC2M 0AC','11'),{code:'unavailable'});
 assert.throws(()=>cost(late.seed,'EC2M 0AZ'),/No delivery data/);
 assert.throws(()=>cost(late.seed,'M1 0AA'),{code:'unsupported_area'});
});
test('failed revisits revoke old availability and missing targets never inherit prices',()=>{
 const input=sample();
 input.captures.shift();
 Object.assign(input.captures.at(-1),{status:'failed',items:[],media:[]});
 const {coverage,seed}=build(input);
 assert.deepEqual(coverage.gaps.map(g=>g.status),['missing','failed']);
 for(const minutes of [540,720])assert.throws(()=>cost(seed,'EC2M 0AA','09',minutes),{code:'unavailable'});
 input.captures=[];
 const empty=build(input);
 assert.equal(empty.seed,null);assert.equal(empty.coverage.gaps.length,58);
});
test('reject malformed input, contradictory snapshots and private fields',()=>{
 for(const [patch,error] of [
  [p=>p.items[0].pence=1.2,/Invalid menu item/],
  [p=>p.items[0].id='',/Invalid menu item/],
  [p=>p.items[0].email='example',/Unexpected fields/],
  [p=>p.customer={},/Unexpected fields/],
  [p=>p.observed_at='2026-02-30T09:00:00Z',/UTC/],
  [p=>p.media[0].subject='unknown-product',/Unlinked/],
  [p=>p.items.push({...p.items[0],pence:99}),/Contradictory/]
 ]){
  const input=sample();patch(input.captures[0]);assert.throws(()=>normalize(input),error);
 }
 const input=sample(),first=input.captures[0];
 input.captures.push(structuredClone(first));
 assert.equal(normalize(input).duplicates,2);
 input.captures.at(-1).items[0].pence=99;
 assert.throws(()=>normalize(input),/Conflicting capture ID/);
 input.captures.at(-1).id='another';
 assert.throws(()=>normalize(input),/Conflicting snapshots/);
 input.label='real';assert.throws(()=>normalize(input),/digest/);
});
test('London observation month is independent of UTC month and service dates',()=>{
 const input=sample();
 input.captures[0].observed_at='2026-05-31T23:30:00Z';
 assert.deepEqual(build(input).coverage.observation_months,{'2026-06':59});
});
