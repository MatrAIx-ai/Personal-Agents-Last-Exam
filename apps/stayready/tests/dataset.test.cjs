'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const plugin=require('../plugin.cjs');
const {buildScenario,itineraries}=require('../scripts/generate-dataset.cjs');
const {assertScenarioGoals}=require('./dataset-assertions.cjs');
const root=path.resolve(__dirname,'../datasets'),manifest=require('../datasets/manifest.json'),profiles=require('../datasets/authored/profiles.json');
const read=file=>JSON.parse(fs.readFileSync(file)),sha=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');

test('all 96 authored stays reproduce through public plugin calls with their own trusted identities',()=>{
 for(const entry of manifest.scenarios){
  const trip=itineraries.find(t=>t.id===entry.scenario_id),generated=buildScenario(trip),bytes=fs.readFileSync(path.join(root,entry.file));
  assert.equal(sha(bytes),entry.sha256);assert.deepEqual(generated.data,JSON.parse(bytes));assert.deepEqual(generated.binding,read(path.join(root,entry.binding_file)));assert.deepEqual(generated.future_events,read(path.join(root,entry.future_events_file)));
  assert.equal(generated.initial_time,entry.initial_time);assert(generated.data.history.every(h=>Date.parse(h.at)<Date.parse(entry.initial_time)));
  assert(generated.future_events.every(e=>Date.parse(e.at)>Date.parse(entry.initial_time)));
  assertScenarioGoals(entry,generated.data,trip,profiles.households[trip.household]);
 }
});
test('per-seed identity binding cannot be replaced by a different household binding',()=>{
 const a=manifest.scenarios[0],b=manifest.scenarios.find(e=>e.household!==a.household),data=read(path.join(root,a.file)),wrong=read(path.join(root,b.binding_file)),before=structuredClone(data);
 assert.throws(()=>plugin.validateSeed({binding:wrong},data),{code:'invalid_seed'});assert.deepEqual(data,before);
});
test('empty reserved need slots imply no functional requirement or source authority',()=>{
 let emptyAccess=0,emptyMeal=0;
 for(const entry of manifest.scenarios){const data=read(path.join(root,entry.file));for(const n of data.needs)if(n.conditions===null){assert.deepEqual(n.source_ids,[]);assert.deepEqual(n.source_versions,[]);if(n.service==='step_free_access')emptyAccess++;if(n.service==='breakfast')emptyMeal++;}}
 assert(emptyAccess>0&&emptyMeal>0);
});
test('full delivered declaration, immutable catalog inputs and descriptive frequency reports agree',()=>{
 const base=require('../contribution/dataset.json'),full=require('../datasets/declaration.json'),diversity=require('../datasets/diversity.json'),coverage=require('../datasets/coverage.json');
 const source=base.sources.find(s=>s.source_id==='authored-itinerary-library');assert.equal(base.expected_counts.records,20);assert.equal(source.uri,'../datasets/declaration.json');assert.equal(source.generation.parameters.manifest,'../datasets/manifest.json');assert.equal(full.expected_counts.records,manifest.expected_counts.records);assert.equal(coverage.total_records,full.expected_counts.records);
 assert.equal(coverage.timezone,'Europe/London');assert.equal(diversity.item1_identities.properties.distinct_values,Object.keys(profiles.properties).length);
 for(const input of manifest.generation.inputs)assert.equal(sha(fs.readFileSync(path.join(__dirname,'..',input.file))),input.sha256,input.file);
 const used=new Set(manifest.scenarios.flatMap(e=>Object.values(e.reply_templates)));assert.equal(diversity.item5_reply_text.used_template_ids.distinct_values,used.size);
 assert(diversity.item6_timing.reply_calendar_relationships.overnight>0);assert(diversity.item6_timing.reply_calendar_relationships.spans_weekend>0);
});
