'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), path = require('node:path'), fs = require('node:fs');
const {cities, getCity, citySeed, publicCity} = require('../src/cities.cjs');
const {validateSeed} = require('../src/model.cjs');
const {handleTool} = require('../src/operations.cjs');
const {historyPackage} = require('../src/history-package.cjs');
const {generateHistory, cityConfig, localInstant, coverage} = require('../src/history.cjs');
const {monthOf} = require('../gui/history-query.js');
const {compile}=require('./schema-validator.cjs');
const tools=require('../tools.json');
const viewSchema=compile(tools.find(t=>t.name==='uber.view.get').outputSchema,path.resolve(__dirname,'../schemas'));
const ctx = {role:'infra', binding:require('../fixtures/binding.json'), virtual_now:'2027-01-01T08:00:00Z'};
test('all ten cities have complete, distinct directed routes and valid history packages', () => {
  assert.equal(cities().length,10);
  for (const city of cities()) {
    assert.equal(city.status,'ready');
    const seed = citySeed(city.id), count = seed.locations.length;
    assert.ok(count >= 50 && count <= 100);
    assert.equal(seed.routes.length,count*(count-1));
    assert.equal(new Set(seed.routes.map(r=>r.origin_id+'/'+r.destination_id)).size,seed.routes.length);
    validateSeed(ctx,seed);
    const history = historyPackage(undefined,city.id);
    assert.deepEqual(generateHistory(undefined,city.id),history.data);
    assert.equal(history.data.trips.length,336);
    assert.equal(history.data.receipts.length,312);
    assert.equal(coverage(history.data).timezone,city.timezone);
    assert.ok(history.data.trips.every(t=>t.provenance.dataset_id==='uber-'+city.id+'-history-v1'));
    const view=handleTool(ctx,history.data,'uber.view.get',{}).result;
    assert.equal(view.city.id,city.id);
    assert.ok(viewSchema({...view,status:'ok',app_id:'uber',version:{epoch:1,revision:0}}),'City history view output schema');
    if(city.id!=='chicago'){
      const directory=path.join(__dirname,'../data/cities',city.id);
      const routes=fs.readFileSync(path.join(directory,'routes.provisional.jsonl'),'utf8').trim().split('\n').map(JSON.parse);
      const published=new Map(seed.routes.map(r=>[r.origin_id+'/'+r.destination_id,r]));
      const graphics=new Map();
      for(const r of routes){
        const runtime=published.get(r.origin_id+'/'+r.destination_id);
        assert.equal(runtime.distance_m,r.distance_m);assert.equal(runtime.baseline_duration_s,r.baseline_duration_s);
        if(!graphics.has(r.origin_id))graphics.set(r.origin_id,JSON.parse(fs.readFileSync(path.join(__dirname,'../gui',city.map_path,r.origin_id+'.json'))));
        assert.equal(graphics.get(r.origin_id)[r.destination_id],r.geometry.value);
      }
    }
    const map = JSON.parse(fs.readFileSync(path.join(__dirname,'../gui',city.map_path,'roads.json')));
    assert.ok(map.roads.length>100);
    const dir = path.join(__dirname, '../gui', city.map_path);
    const meta = JSON.parse(fs.readFileSync(path.join(dir, 'topo.json')));
    assert.equal(require('node:crypto').createHash('sha256').update(fs.readFileSync(path.join(dir, 'topo.jpg'))).digest('hex'), meta.sha256);
    const [w,s,e,n] = meta.bbox;
    assert.ok(seed.locations.every(p => p.longitude >= w && p.longitude <= e && p.latitude >= s && p.latitude <= n));
  }
});
test('foreign-city places and historical provenance are rejected', () => {
  const seed = citySeed('new-york');
  const wrong = structuredClone(seed); wrong.locations[0]=citySeed('seattle').locations[0];
  assert.throws(()=>validateSeed(ctx,wrong),/selected city/);
  assert.throws(()=>handleTool(ctx,seed,'uber.quotes.create',{origin_id:seed.locations[0].id,destination_id:citySeed('seattle').locations[0].id}));
  const history = historyPackage(undefined,'new-york').data;
  history.trips[0].provenance.dataset_id='uber-chicago-history-v1';
  assert.throws(()=>validateSeed(ctx,history),/selected city/);
  assert.throws(()=>getCity('unsupported'));
});
test('local dates, month boundaries and evaluation cutoffs follow each city timezone', () => {
  for (const [city,winter,summer] of [['new-york',13,12],['chicago',14,13],['los-angeles',16,15],['san-francisco',16,15],['seattle',16,15],['boston',13,12],['washington-dc',13,12],['miami',13,12],['dallas',14,13],['atlanta',13,12]]) {
    const timezone=getCity(city).timezone;
    assert.equal(localInstant(2025,1,15,8,0,timezone),`2025-01-15T${winter}:00:00.000Z`);
    assert.equal(localInstant(2025,7,15,8,0,timezone),`2025-07-15T${summer}:00:00.000Z`);
    const cutoff=cityConfig(city).default_as_of;
    assert.equal(monthOf(cutoff,timezone),'2027-01');
    assert.equal(monthOf(new Date(Date.parse(cutoff)-1).toISOString(),timezone),'2026-12');
    const data=historyPackage(undefined,city).data;
    data.trips=[{...data.trips[0],created_at:'2026-01-01T06:30:00Z'}];
    const result=handleTool(ctx,data,'uber.rides.list',{month:'2026-01'}).result;
    assert.equal(result.total,timezone !== 'America/Los_Angeles'?1:0);
  }
});
