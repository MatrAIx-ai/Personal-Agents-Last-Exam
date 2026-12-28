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
 assert.equal(diversity.item5_reply_text.actual_messages.distinct_values,coverage.prior_history.replies);
 assert.equal(diversity.item5_reply_text.authored_event_messages,coverage.prior_history.replies+coverage.future_events_excluded);
 assert.equal(coverage.mixed_records,manifest.scenarios.length);
 assert.equal(coverage.synthetic_records+coverage.mixed_records,coverage.total_records);
 for(const m of Object.values(coverage.monthly)){
  assert.equal(m.by_source['stayready.property'],m.mixed_records);
  assert.equal(m.records,Object.values(m.by_source).reduce((a,b)=>a+b,0));
 }
 assert(diversity.item6_timing.reply_calendar_relationships.overnight>0);assert(diversity.item6_timing.reply_calendar_relationships.spans_weekend>0);
});

function checkJpeg(file, source) {
  const bytes = fs.readFileSync(path.join(__dirname, '../gui/public', file));
  assert.equal(bytes.readUInt16BE(), 0xffd8, file);
  assert.equal(source.bytes, bytes.length, file);
  assert.equal(sha(bytes), source.sha256, file);
}

test('published listings, November service guidance and local photographs match the actual runtime records', () => {
 const {publicFields,sourceIds}=require('../scripts/listings.cjs');
 const observations=require('../datasets/observations.json');
 const base=require('../fixtures/minimal.json'), full=require('../datasets/declaration.json');
 const media=require('../gui/public/media/provenance.json');
 const dir=path.join(__dirname,'../gui/public');
 const files=Object.keys(media);
 assert.equal(files.length,15);
 assert.deepEqual(fs.readdirSync(path.join(dir,'media')).filter(f=>/\.(png|jpg|jpeg)$/i.test(f)).sort(),files.sort());
 for(const file of files){
  const item=media[file];
  assert.match(file,/\.jpg$/);
  assert.match(item.source,/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
  assert.match(item.licenseUrl,/^https:\/\/creativecommons\.org\//);
  assert(item.author.length && item.license.length && item.sourceRevision);
  checkJpeg('media/'+file,item);
 }
 const all=new Set(full.record_source_ids);
 for(const s of Object.values(observations.guidance)){
  assert.equal(s.collected_on,'2026-11-26');
  assert(base.property.policy_text.includes(s.guest_guidance));
  assert(all.has(s.source_id));
 }
 for(const [key,listing] of Object.entries(observations.listings)){
  const fields=publicFields(key);
  const entity=key==='harbor-lantern'?base:read(path.join(root,manifest.scenarios.find(e=>e.property===key).file));
  for(const [k,v] of Object.entries(fields))assert.deepEqual(entity.property[k],v);
  assert.equal(listing.rating_evidence.split('/').pop(),fields.rating.score.toFixed(1)+'.svg');
  const declaration=entity===base?require('../contribution/dataset.json'):full;
  assert(sourceIds(key).every(id=>declaration.record_source_ids.includes(id)));
  assert(media['property-'+key+'.jpg']);
 }
});

test('Each hotel has a distinct OpenStreetMap export centred on its published location', () => {
  const {listings} = require('../datasets/observations.json');
  const {maps, image_source, attribution, width, height} = require('../gui/public/maps/sources.json');
  assert.equal(image_source, 'https://render.openstreetmap.org/cgi-bin/export');
  assert.equal(attribution, '© OpenStreetMap contributors');
  assert.deepEqual(Object.keys(maps).sort(), Object.keys(listings).sort());
  assert.equal(new Set(Object.values(maps).map(map => map.sha256)).size, Object.keys(listings).length);

  for (const [key, map] of Object.entries(maps)) {
    const location = listings[key].facts.location;
    const {lat, lng} = location;
    assert.equal(location.map, '/maps/' + map.file);
    assert(location.attribution.includes(attribution));
    assert.deepEqual(map.centre, [lat, lng]);
    assert.equal(map.url, `https://www.openstreetmap.org/#map=${map.zoom}/${lat}/${lng}`);
    assert.match(map.collected_on, /^\d{4}-\d{2}-\d{2}$/);
    checkJpeg('maps/' + map.file, map);

    // The pin sits at the image centre. Check the actual export bounds in
    // Web Mercator pixels, allowing one pixel for the map site's rounding.
    const [west, south, east, north] = map.bbox;
    const world = 256 * 2 ** map.zoom;
    const y = degrees => Math.asinh(Math.tan(degrees * Math.PI / 180)) * world / (2 * Math.PI);
    assert(Math.abs((east - west) * world / 360 - width) <= 1, key);
    assert(Math.abs(y(north) - y(south) - height) <= 1, key);
    assert(Math.abs(((west + east) / 2 - lng) * world / 360) <= 1, key);
    assert(Math.abs((y(north) + y(south)) / 2 - y(lat)) <= 1, key);
  }
});

test('arrival confirmations retain the local desk hours agreed for each request, including overnight changes',()=>{
 const zone='Europe/London';
 const clock=new Intl.DateTimeFormat('en-GB',{timeZone:zone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
 const date=new Intl.DateTimeFormat('en-GB',{timeZone:zone,day:'numeric',month:'short'});
 const zoneName=new Intl.DateTimeFormat('en-GB',{timeZone:zone,timeZoneName:'short'});
 const durations=new Set(),zones=new Set();
 let overnight=0,confirmed=0,prospective=0;
 for(const entry of manifest.scenarios){
  const data=read(path.join(root,entry.file));
  const windows=itineraries.find(t=>t.id===entry.scenario_id).timeline.filter(s=>s.arrival_window);
  const arrivals=data.requests.filter(r=>r.final_reply?.terms?.service==='late_arrival');
  confirmed+=arrivals.length;
  for(const e of read(path.join(root,entry.future_events_file))){
   if(e.payload.terms?.service!=='late_arrival')continue;
   arrivals.push({final_reply:{...e.payload,event_id:e.event_id},conditions:e.payload.target.request_conditions});
   prospective++;
  }
  assert.equal(arrivals.length,windows.length,entry.scenario_id);
  for(const [i,r] of arrivals.entries()){
   const {terms,message}=r.final_reply;
   const {start,end}=terms.arrival_window;
   const times=[new Date(start),new Date(end)],eta=Date.parse(r.conditions.arrival_at);
   assert(times[0]<=eta&&eta<times[1],r.final_reply.event_id);
   assert.deepEqual(times.map(t=>clock.format(t)),['start','end'].map(k=>windows[i].arrival_window[k].split(' ')[1]));
   if(date.format(times[0])!==date.format(times[1]))overnight++;
   for(const t of times){
    const zoneLabel=zoneName.formatToParts(t).find(part=>part.type==='timeZoneName').value;
    zones.add(zoneLabel);
    for(const text of [clock.format(t),date.format(t),zoneLabel])assert(message.includes(text),r.final_reply.event_id+' missing '+text);
   }
   if(r.predecessor)assert(Date.parse(r.predecessor.terms.arrival_window.end)<eta);
   durations.add(times[1]-times[0]);
  }
 }
 assert.equal(confirmed,38);assert.equal(prospective,1);assert(overnight>0);assert(durations.size>1);
 assert.deepEqual([...zones].sort(),['BST','GMT']);
});

test('UK room terms and local hours match the selected rate on every stay',()=>{
 const {policies}=require('../datasets/observations.json');
 const {rateTerms}=require('../scripts/listings.cjs');
 const rateNames=new Set(),zones=new Set();
 const time=new Intl.DateTimeFormat('en-GB',{hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:'Europe/London'});
 const rules={Flex:/13:00 UK time on arrival day/, 'Semi-Flex':/three full days.*23:59 UK time on Tuesday/,
  Advance:/28 full days/, Standard:/non-refundable/, 'Non-Flex':/No cancellation, refund or date change/};
 const check=(data,rate)=>{
  assert.equal(data.property.reception_hours,'Open 24 hours');
  assert.match(data.property.policy_text,/after 23:00/);
  assert.equal(time.format(new Date(data.stay.check_in)),'15:00');
  assert.equal(time.format(new Date(data.stay.check_out)),'12:00');
  zones.add(new Date(data.stay.check_out).getUTCHours());
  assert.match(data.stay.cancellation_policy,rules[rate]);
  assert.equal(data.stay.cancellation_policy,policies.rates.facts[rate]);
  rateNames.add(rate);
  for(const r of data.requests)for(const reply of r.replies){
   assert.doesNotMatch(reply.message,/reception closes|night bell|entrance will close|garden entrance|side street door|street-side lobby|courtyard gate/i);
   if(reply.terms?.service==='step_free_access'){
    assert.deepEqual(reply.terms.window,{start:data.stay.check_in,end:data.stay.check_out});
    for(const clock of ['15:00','12:00'])assert(reply.message.includes(clock),reply.event_id);
   }
   if(reply.terms?.service==='late_arrival')assert.equal(reply.terms.access_method_id,'meet-at-reception');
  }
 };
 check(require('../fixtures/minimal.json'),'Flex');
 for(const e of manifest.scenarios)check(read(path.join(root,e.file)),itineraries.find(t=>t.id===e.scenario_id).rate);
 assert.deepEqual(rateNames,new Set(Object.keys(rules)));
 assert.deepEqual(zones,new Set([11,12]));
 assert.throws(()=>rateTerms('unlisted'),/Unknown room rate/);
});

test('published ramp information stays on York Way, other bookings carry assistance requests only',()=>{
 const base=require('../fixtures/minimal.json');
 const {listings,policies}=require('../datasets/observations.json');
 assert.match(base.property.address,/26–30 York Way/);
 assert.equal(base.property.routes[0].label,policies.kingsGuide.facts.route);
 assert.equal(base.property.entrances[0].label,policies.kingsGuide.facts.entrance);
 assert.equal(base.property.routes[0].uses_lift,true);
 const seen=new Set();
 for(const entry of manifest.scenarios){
  const {property:p}=read(path.join(root,entry.file));
  const listing=listings[entry.property];
  assert.equal(listing.access_review.url,listing.url);
  assert(!entry.source_ids.includes('kings-cross-access'));
  assert.equal(p.entrances.length,1);
  assert.equal(p.entrances[0].label,'Check with reception');
  for(const route of p.routes){
   assert.equal(route.scope,'guest_request');
   assert.equal(route.uses_lift,null);
   assert.doesNotMatch(route.label,/door|stairs|entrance|lift|corridor|ramp/i);
  }
  assert.equal(p.routes.find(r=>r.id==='standard-arrival').step_free,null);
  seen.add(p.id);
 }
 assert.equal(seen.size,8);
 const credits=require('../gui/public/media/provenance.json');
 for(const file of ['room-twin.jpg','service-breakfast.jpg','service-breakfast-continental.jpg'])
   assert.match(credits[file].title,/Premier Inn/);
});
