'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const app=path.resolve(__dirname,'..'),root=path.join(app,'datasets');
const read=file=>JSON.parse(fs.readFileSync(file,'utf8')),sha=value=>crypto.createHash('sha256').update(value).digest('hex');
const manifest=read(path.join(root,'manifest.json')),timezone=manifest.timezone;
const model=require('../src/model.cjs'),{propertyDate}=require('../src/common.cjs');
const {compile}=require('../src/schema-validator.cjs');
const validSeed=compile(read(path.join(app,'schemas/seed.schema.json')),app),validDataset=compile(read(path.join(app,'schemas/dataset.schema.json')),app);
const from='2025-01-01',through='2026-12-31';
const day=value=>value.length===10?value:propertyDate({property:{timezone}},value);
const clock=value=>new Intl.DateTimeFormat('en-GB',{timeZone:timezone,hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).format(new Date(value));
const sorted=set=>[...set].sort(),freq=values=>Object.fromEntries([...values.reduce((m,v)=>m.set(String(v),(m.get(String(v))||0)+1),new Map())].sort(([a],[b])=>a.localeCompare(b)));
const histogram=values=>({distinct_values:new Set(values.map(String)).size,samples:values.length,frequencies:freq(values)});
const months=Object.fromEntries(Array.from({length:24},(_,i)=>[`${2025+Math.floor(i/12)}-${String(i%12+1).padStart(2,'0')}`,{scenarios:0,records:0,synthetic_records:0,real_records:0,mixed_records:0,by_source:{},occurrence_dates:new Set(),service_dates:new Set(),timestamped_records:0}]));
const dates=new Set(),occurrences=new Set(),services=new Set(),sources={},recordIds=new Set(),personNames=new Map(),propertyNames=new Map();
const samples={hotels:[],accounts:[],people:[],companions:[],request_counts:[],statuses:[],sequences:[],first_services:[],first_statuses:[],source_counts:[],slot_counts:[],active_need_counts:[],active_services:[],meal_facts:[],person_meals:[],private_notes:[],reply_messages:[],source_clocks:[],submission_clocks:[],submission_minutes:[],request_days_per_seed:[],gaps_after_previous_reply_hours:[],reply_delay_hours:[],arrival_day:[],hours_until_arrival:[],action_clocks:[]};
const workflowDays={},replyFacts={replies:0,acknowledged:0,final:0,overnight:0,multiple_day:0,spans_weekend:0};
let total=0,undated=0,references=0,accessActive=0,accessEmpty=0,loadedRequests=0,loadedHistory=0,futureEvents=0;
const invalid=[],outOfWindow=[],errors=[];
function dateRecord(value,source,kind,identity){
 const numeric=Date.parse(value.length===10?value+'T00:00:00Z':value);
 if(!Number.isFinite(numeric)||value.length===10&&new Date(numeric).toISOString().slice(0,10)!==value){invalid.push({identity,value});return;}
 const local=day(value);if(local<from||local>through){outOfWindow.push({identity,value});return;}
 dates.add(local);sources[source].dates.add(local);references++;(kind==='occurrence'?occurrences:services).add(local);months[local.slice(0,7)][kind+'_dates'].add(local);
}
function record(value,type,fields,entry){
 const identity=entry.scenario_id+'/'+type+'/'+value.id;assert(!recordIds.has(identity));recordIds.add(identity);
 const source='stayready.'+type;sources[source]||={records:0,real_records:0,synthetic_records:0,mixed_records:0,dates:new Set()};sources[source].records++;const partition=type==='property'?'mixed_records':'synthetic_records';
 sources[source][partition]++;total++;
 const month=months[day(entry.stay_check_in).slice(0,7)];month.records++;month[partition]++;
 month.by_source[source]=(month.by_source[source]||0)+1;if(!fields.length)undated++;
 for(const [value,kind] of fields)dateRecord(value,source,kind,identity);
 if(['source','request','history'].includes(type)){const timestamp=type==='source'?value.observed_at:type==='request'?value.submitted_at:value.at;months[day(timestamp).slice(0,7)].timestamped_records++;}
}
const occurrence=(...v)=>v.filter(Boolean).map(x=>[x,'occurrence']),service=(...v)=>v.filter(Boolean).map(x=>[x,'service']);
const conditionDates=c=>c?service(c.arrival_at,c.window?.start,c.window?.end,...(c.morning_dates||[])):[];
function weekendBetween(a,b){for(let t=Date.parse(day(a)+'T12:00:00Z');t<=Date.parse(day(b)+'T12:00:00Z');t+=86400000)if([0,6].includes(new Date(t).getUTCDay()))return true;return false;}
const {messages}=read(path.join(root,'authored/replies.json'));
const {publicFields,sourceIds}=require('./listings.cjs');
const observations=read(path.join(root,'observations.json'));
const publicRecords=[...Object.values(observations.guidance),...Object.values(observations.policies),...Object.values(observations.listings)];
const publicMonths={};
for(const item of publicRecords){
 assert.equal(item.kind,'real');assert.match(item.url,/^https:/);
 const m=item.collected_on.slice(0,7);
 (publicMonths[m]??=[]).push(item.source_id);
 if(item.artifacts)for(const artifact of item.artifacts)assert.equal(sha(fs.readFileSync(path.join(app,artifact.file))),artifact.sha256);
 else assert.equal(sha(JSON.stringify(item.facts)),item.normalized_facts_sha256);
}
// Check-in month describes the simulated stay. Public observations have
// their own dates, regardless of how many times a listing is reused.
const policyAudit={
 status:'UK reference rules applied to simulated stays, no historical rate or room inventory claim',
 sources:Object.fromEntries(publicRecords.map(item=>[item.source_id,{url:item.url,observed:item.collected_on}])),
 by_check_in_month:{},scenarios:[]
};
const rates=observations.policies.rates.facts;
const seenMessages=new Set();
function checkMessage(id,text){
 assert.equal(messages[id],text,id);assert(!seenMessages.has(id));seenMessages.add(id);
}

for(const entry of manifest.scenarios){
 try{
  const bytes=fs.readFileSync(path.join(root,entry.file)),bindingBytes=fs.readFileSync(path.join(root,entry.binding_file)),futureBytes=fs.readFileSync(path.join(root,entry.future_events_file));
  assert.equal(sha(bytes),entry.sha256);assert.equal(bytes.length,entry.bytes);assert.equal(sha(bindingBytes),entry.binding_sha256);assert.equal(sha(futureBytes),entry.future_events_sha256);
  const data=JSON.parse(bytes),binding=JSON.parse(bindingBytes),future=JSON.parse(futureBytes);assert(validSeed(data));assert.equal(model.validateSeed({binding},data),true);
  assert.equal(data.property.timezone,timezone);assert.equal(data.stay.guest_person_ids.length,2);assert.equal(Date.parse(day(data.stay.check_out))-Date.parse(day(data.stay.check_in)),2*86400000);
  assert.equal(data.stay.property_id,data.property.id);assert.equal(data.account_id,entry.account_id);assert.equal(entry.kind,'mixed');
  assert.deepEqual(entry.source_ids,['authored-itinerary-library',...sourceIds(entry.property)]);
  for(const [field,value] of Object.entries(publicFields(entry.property)))assert.deepEqual(data.property[field],value);
  const rate=Object.keys(rates).find(k=>rates[k]===data.stay.cancellation_policy);
  assert(rate,'Unpublished cancellation terms');
  const month=day(data.stay.check_in).slice(0,7);
  const slice=policyAudit.by_check_in_month[month]??={property_records:0,by_listing:{},by_rate:{}};
  slice.property_records++;
  const listing=observations.listings[entry.property].source_id;
  slice.by_listing[listing]=(slice.by_listing[listing]||0)+1;
  slice.by_rate[rate]=(slice.by_rate[rate]||0)+1;
  policyAudit.scenarios.push({id:entry.scenario_id,initial_time:entry.initial_time,listing,rate,
   check_in:clock(data.stay.check_in),check_out:clock(data.stay.check_out),
   published_routes:data.property.routes.filter(r=>r.scope==='published_access').length,
   source_ids:entry.source_ids.filter(key=>Object.hasOwn(policyAudit.sources,key))});
  for(const e of future)if(e.operation==='stayready.hotel_reply')checkMessage(e.event_id,e.payload.message);
  assert.deepEqual(binding.people,data.people.map(p=>({person_id:p.id,name:p.name})));assert.equal(binding.accounts[0].owner_person_id,data.owner_person_id);assert.equal(binding.accounts[0].account_id,data.account_id);
  assert.deepEqual(entry.record_counts,{property:1,stay:1,...Object.fromEntries(['people','sources','needs','requests','commitments','history'].map(k=>[k,data[k].length]))});
  assert(data.sources.every(s=>Date.parse(s.observed_at)<=Date.parse(entry.initial_time)));
  assert(data.requests.every(r=>Date.parse(r.submitted_at)<Date.parse(entry.initial_time)&&r.replies.every(reply=>Date.parse(reply.at)<Date.parse(entry.initial_time))));
  assert(data.history.every(h=>Date.parse(h.at)<Date.parse(entry.initial_time)));
  assert(future.every(e=>Date.parse(e.at)>Date.parse(entry.initial_time)));assert.equal(future.length,entry.future_event_count);futureEvents+=future.length;
  for(const p of data.people){if(personNames.has(p.id))assert.equal(personNames.get(p.id),p.name,'A stable person ID must never change identity');personNames.set(p.id,p.name);samples.people.push(p.id);}
  if(propertyNames.has(data.property.id))assert.equal(propertyNames.get(data.property.id),data.property.name);propertyNames.set(data.property.id,data.property.name);
  samples.hotels.push(data.property.name);samples.accounts.push(data.account_id);samples.companions.push(data.stay.guest_person_ids.find(id=>id!==data.owner_person_id));
  samples.request_counts.push(data.requests.length);samples.source_counts.push(data.sources.length);samples.slot_counts.push(data.needs.length);samples.active_need_counts.push(data.needs.filter(n=>n.conditions).length);
  samples.sequences.push(data.requests.map(r=>r.conditions.service+':'+r.action+':'+r.status).join(' → '));
  if(data.requests.length){samples.first_services.push(data.requests[0].conditions.service);samples.first_statuses.push(data.requests[0].status);}
  samples.arrival_day.push(day(data.stay.check_in).slice(8));(workflowDays[entry.workflow]||=[]).push(day(data.stay.check_in).slice(8));
  samples.hours_until_arrival.push(((Date.parse(entry.arrival_at)-Date.parse(entry.initial_time))/3600000).toFixed(3));
  const requestDays=new Set();let previous=null;
  for(const r of data.requests){
   loadedRequests++;requestDays.add(day(r.submitted_at));samples.statuses.push(r.status);samples.submission_clocks.push(clock(r.submitted_at));samples.submission_minutes.push(clock(r.submitted_at).slice(3,5));
   if(previous?.replies.length)samples.gaps_after_previous_reply_hours.push(((Date.parse(r.submitted_at)-Date.parse(previous.replies.at(-1).at))/3600000).toFixed(3));previous=r;
   assert(data.history.some(h=>h.operation==='stayready.request.submit'&&h.target_id===r.id));
   for(const reply of r.replies){
    assert(data.history.some(h=>h.event_id===reply.event_id&&h.target_id===r.id&&h.outcome===(r.action==='cancel'&&reply.outcome==='confirmed'?'cancelled':reply.outcome)));
    assert(Date.parse(reply.at)>Date.parse(r.submitted_at));assert(!/[{}]/.test(reply.message),'Reply template placeholders must be fully replaced');
    samples.reply_messages.push(reply.message);checkMessage(reply.event_id,reply.message);
    replyFacts.replies++;if(reply.outcome==='acknowledged')replyFacts.acknowledged++;else replyFacts.final++;
    const elapsed=(Date.parse(reply.at)-Date.parse(r.submitted_at))/3600000;samples.reply_delay_hours.push(elapsed.toFixed(3));
    if(day(reply.at)>day(r.submitted_at))replyFacts.overnight++;if(elapsed>=48)replyFacts.multiple_day++;if(weekendBetween(r.submitted_at,reply.at))replyFacts.spans_weekend++;
   }
  }
  samples.request_days_per_seed.push(requestDays.size);
  for(const s of data.sources){samples.source_clocks.push(clock(s.observed_at));if(s.fields.meal_request){samples.meal_facts.push(s.fields.meal_request);samples.person_meals.push(s.person_id+' | '+s.fields.meal_request);}if(s.fields.private_background)samples.private_notes.push(s.fields.private_background);}
  for(const n of data.needs){if(n.conditions)samples.active_services.push(n.service);else{assert.equal(n.source_ids.length,0);assert.equal(n.source_versions.length,0);}if(n.service==='step_free_access')n.conditions?accessActive++:accessEmpty++;}
  for(const h of data.history)if(h.kind==='operation')samples.action_clocks.push(clock(h.at));
  loadedHistory+=data.history.length;months[day(entry.stay_check_in).slice(0,7)].scenarios++;
  record(data.property,'property',[],entry);record(data.stay,'stay',service(data.stay.check_in,data.stay.check_out),entry);
  for(const v of data.people)record(v,'person',[],entry);for(const v of data.sources)record(v,'source',occurrence(v.observed_at),entry);
  for(const v of data.needs)record(v,'need',conditionDates(v.conditions),entry);for(const v of data.requests)record(v,'request',occurrence(v.submitted_at,...v.replies.map(r=>r.at)),entry);
  for(const v of data.commitments)record(v,'commitment',[...occurrence(v.confirmed_at,...v.unavailability.map(n=>n.recorded_at)),...conditionDates(v.terms),...service(v.terms.arrival_window?.start,v.terms.arrival_window?.end,...v.unavailability.map(n=>n.effective_at))],entry);
  for(const v of data.history)record(v,'history',occurrence(v.at),entry);
 }catch(error){errors.push(entry.scenario_id+': '+error.message);}
}
assert.equal(errors.length+invalid.length+outOfWindow.length,0,JSON.stringify({errors,invalid,outOfWindow},null,2));
assert.deepEqual(sorted(seenMessages),Object.keys(messages).sort());
assert.equal(new Set(Object.values(messages)).size,seenMessages.size,'Duplicate reply body');
assert.equal(new Set(samples.private_notes).size,samples.private_notes.length,'Duplicate private note');
assert.equal(manifest.scenarios.length,96);assert(Object.values(months).every(m=>m.scenarios>0));assert.equal(total,manifest.expected_counts.records);
for(const input of manifest.generation.inputs)assert.equal(sha(fs.readFileSync(path.join(app,input.file))),input.sha256,'Generation input changed: '+input.file);
assert.equal(sha(fs.readFileSync(path.join(app,manifest.generation.script))),manifest.generation.script_sha256);
const declaration=read(path.join(root,'declaration.json')),base=read(path.join(app,'contribution/dataset.json'));
assert(validDataset(declaration));assert(validDataset(base));assert.equal(declaration.expected_counts.records,total);assert.equal(declaration.dataset_id,manifest.dataset_id);assert.equal(declaration.sources[0].uri,'manifest.json');
assert.equal(base.expected_counts.records,model.records(read(path.join(app,'fixtures/minimal.json'))).length);
const declared=base.sources.find(s=>s.source_id==='authored-itinerary-library');assert.equal(declared.uri,'../datasets/declaration.json');assert.deepEqual(declared.generation.parameters.expected_counts,{scenarios:96,records:total,assets:0});
const missing=[];for(let t=Date.parse(from);t<=Date.parse(through);t+=86400000){const d=new Date(t).toISOString().slice(0,10);if(!dates.has(d))missing.push(d);}
const common={dataset_id:manifest.dataset_id,version:manifest.version,timezone,manifest_sha256:sha(fs.readFileSync(path.join(root,'manifest.json'))),counting_script_sha256:sha(fs.readFileSync(__filename))};
const mixed=sources['stayready.property'].mixed_records;
const coverage={...common,
 public_source_partition:{real_observations:publicRecords.length,by_collection_month:publicMonths,
  baseline_only_listing:'listing-harbor-lantern',observations:'observations.json',
  treatment:'Unique source observations outside runtime totals. Reusing a static fact across stays adds no dated guest event.'},
 coverage_window:manifest.coverage_window,scenarios:96,total_records:total,real_records:0,synthetic_records:total-mixed,mixed_records:mixed,undated_records_excluded_from_date_counts:undated,represented_date_references:references,global_distinct_dates:dates.size,earliest_date:sorted(dates)[0],latest_date:sorted(dates).at(-1),observed_or_confirmed_occurrence_dates:sorted(occurrences),represented_service_dates:sorted(services),global_dates:sorted(dates),missing_calendar_dates:missing,prior_history:{requests:loadedRequests,history_records:loadedHistory,replies:replyFacts.replies,acknowledgments:replyFacts.acknowledged},future_events_excluded:futureEvents,
 monthly:Object.fromEntries(Object.entries(months).map(([m,v])=>[m,{...v,occurrence_dates:sorted(v.occurrence_dates),service_dates:sorted(v.service_dates),distinct_dates:new Set([...v.occurrence_dates,...v.service_dates]).size}])),sources:Object.fromEntries(Object.entries(sources).map(([s,v])=>[s,{...v,distinct_dates:v.dates.size,dates:sorted(v.dates)}])),invalid_dates:invalid,out_of_window_dates:outOfWindow,validation_errors:errors,
 exclusions:['Static property/identity records and null service slots contribute no occurrence date.','Future event files, itinerary/purpose metadata, binding copies, generation dates and file timestamps are not loaded business history.','Calendar dates are normalized to Europe/London; repeated dates count once across records and sources.','Stay/need/commitment service dates represent obligations, not completed visits.','Static public facts are recorded separately. The 96 property records combine those facts with simulated policies. All guest records are synthetic.']};
assert.equal(coverage.earliest_date,from);assert.equal(coverage.latest_date,through);
const diversity={...common,scope:'Descriptive audit of the actual 96 loaded seeds, not a realism score or diversity target. Frequencies expose remaining authored structure.',
 item1_identities:{properties:histogram(samples.hotels),accounts:histogram(samples.accounts),people:histogram(samples.people),current_companions:histogram(samples.companions),stable_identity_conflicts:0},
 item2_counts_and_sequences:{requests_per_seed:histogram(samples.request_counts),request_statuses:histogram(samples.statuses),sequences:histogram(samples.sequences),monthly_scenarios:Object.fromEntries(Object.entries(months).map(([m,v])=>[m,v.scenarios])),monthly_timestamped_records:Object.fromEntries(Object.entries(months).map(([m,v])=>[m,v.timestamped_records]))},
 item3_first_request_and_access:{first_service:histogram(samples.first_services),first_status:histogram(samples.first_statuses),access_slots:{active:accessActive,null:accessEmpty},active_services:histogram(samples.active_services)},
 item4_sources_and_needs:{sources_per_seed:histogram(samples.source_counts),reserved_slots_per_seed:histogram(samples.slot_counts),active_needs_per_seed:histogram(samples.active_need_counts),meal_texts:histogram(samples.meal_facts),person_meal_pairs:histogram(samples.person_meals),private_note_hashes:histogram(samples.private_notes.map(v=>sha(v))),explanation:'Seven reserved slots are a fixed API boundary. Null slots are not claims that a person needs a service; only activated facts create sources.'},
 item5_reply_text:{authored_event_messages:seenMessages.size,actual_messages:histogram(samples.reply_messages),explanation:'Each event has an independently written message. One future message stays outside loaded histories. Partial confirmations state the included and excluded mornings.'},
 item6_timing:{source_observation_local_times:histogram(samples.source_clocks),request_local_times:histogram(samples.submission_clocks),request_minute_values:histogram(samples.submission_minutes),request_dates_per_seed:histogram(samples.request_days_per_seed),hours_after_prior_reply:histogram(samples.gaps_after_previous_reply_hours),reply_delay_hours:histogram(samples.reply_delay_hours),reply_calendar_relationships:replyFacts,operation_local_times:histogram(samples.action_clocks),explanation:'All observation/action/reply times are explicit authored timeline inputs. Repeated desk-hour patterns are exposed; there is no random jitter or index-based schedule.'},
 item7_arrival_days:{all:histogram(samples.arrival_day),by_workflow:Object.fromEntries(Object.entries(workflowDays).map(([k,v])=>[k,histogram(v)]))},
 item8_session_gap:{hours_until_arrival:histogram(samples.hours_until_arrival)},
 limitations:['Author-selected cases are not a statistical model of hotel bookings.','Guest requests for step-free assistance do not establish a building layout. Each run covers a single property.','The same household can recur across independent stays, but loading a seed does not import all of its other stays.','Only the approved step-free functional need is supported; absent access requirements remain null.','A descriptive frequency report cannot by itself establish realism; representative notes, terms and causal sequences require human review.']};
for(const [file,report] of [['coverage.json',coverage],['diversity.json',diversity],['policy-audit.json',policyAudit]])if(process.argv.includes('--write'))fs.writeFileSync(path.join(root,file),JSON.stringify(report,null,2)+'\n');else assert.deepEqual(read(path.join(root,file)),report,file+' differs; investigate before --write.');
console.log(JSON.stringify({scenarios:96,records:total,requests:loadedRequests,history:loadedHistory,replies:replyFacts.replies,global_distinct_dates:dates.size,occurrence_dates:occurrences.size,service_dates:services.size,missing_dates:missing.length,properties:propertyNames.size,people:personNames.size,distinct_reply_messages:diversity.item5_reply_text.actual_messages.distinct_values,real_observations:publicRecords.length,mixed_records:mixed,synthetic_records:total-mixed,future_events_excluded:futureEvents},null,2));
