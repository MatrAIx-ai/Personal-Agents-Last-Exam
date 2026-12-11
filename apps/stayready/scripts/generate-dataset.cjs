'use strict';
// Execute an authored itinerary catalog. There is no PRNG, modulo rotation,
// factorial expansion or timestamp jitter in this generator.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const plugin=require('../plugin.cjs');
const {propertyDate,hash:stateHash}=require('../src/common.cjs');
const app=path.resolve(__dirname,'..'),root=path.join(app,'datasets');
const read=file=>JSON.parse(fs.readFileSync(path.join(app,file),'utf8'));
const profiles=read('datasets/authored/profiles.json');
const itineraries=read('datasets/authored/itineraries.json').trips;
const {messages}=read('datasets/authored/replies.json');
const {publicFields,sourceIds,sources}=require('./listings.cjs');
const baseline=read('fixtures/minimal.json');
const copy=v=>structuredClone(v),json=v=>JSON.stringify(v,null,2)+'\n';
const sha=v=>crypto.createHash('sha256').update(v).digest('hex');
const iso=t=>new Date(t).toISOString().replace('.000Z','Z');
const dayMs=86400000;
const timezone='Europe/London';
function localInstant(date,clock,dayOffset=0){
 const [y,m,d]=date.split('-').map(Number),[h,min]=clock.split(':').map(Number),raw=Date.UTC(y,m-1,d+dayOffset,h,min);
 const parts=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:timezone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(raw).filter(p=>p.type!=='literal').map(p=>[p.type,p.value]));
 return raw-(Date.UTC(+parts.year,+parts.month-1,+parts.day,+parts.hour,+parts.minute,+parts.second)-raw);
}
const dayAt=(date,offset)=>iso(Date.parse(date+'T12:00:00Z')+offset*dayMs).slice(0,10);
const localDay=t=>propertyDate({property:{timezone}},iso(t));
const display=t=>new Intl.DateTimeFormat('en-GB',{timeZone:timezone,day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',timeZoneName:'short',hourCycle:'h23'}).format(new Date(t));
// The en-GB weekday separator changed between the Node 18 and 22 ICU releases.
const datesText=dates=>dates.map(d=>new Intl.DateTimeFormat('en-GB',{timeZone:timezone,weekday:'short',day:'numeric',month:'short'}).format(new Date(d+'T12:00:00Z')).replace(',','')).join(' and ');
const request=(service,who,outcome='confirmed',ack=false,options={})=>({kind:'request',service,who,outcome,ack,...options});
// These are operational stories, weighted by the explicit itinerary choices.
// Different teams and actions have different reasons and schedules.
function story(name){
 const A=(...args)=>request(...args),update=kind=>({kind});
 const stories={
  arrival_ready:[A('arrival','party')],
  arrival_pending:[A('arrival','party','unanswered')],
  arrival_refused:[A('arrival','party','declined',true,{reason:'the entrance is closed for an overnight fire-system inspection during the requested window'})],
  arrival_clarify:[A('arrival','party','needs_clarification',true,{question:'whether the arrival time includes the station-to-hotel journey'})],
  arrival_delayed:[A('arrival','party','confirmed',true),update('arrival_update')],
  arrival_change:[A('arrival','party','confirmed',true),update('arrival_update'),A('arrival','party','confirmed',false,{action:'change'})],
  meal_ready:[A('breakfast','focus')],
  meal_partial:[A('breakfast','focus','confirmed',true,{partial:true,reason:'the requested ingredients are available for that morning only'})],
  meal_refused:[A('breakfast','focus','declined',true,{reason:'the kitchen cannot verify the requested preparation with its available ingredients'})],
  meal_unanswered:[A('breakfast','focus','unanswered')],
  meal_change:[A('breakfast','focus'),update('meal_update'),A('breakfast','focus','confirmed',true,{action:'change'})],
  access_ready:[A('access','focus')],
  route_outage:[A('access','focus','confirmed',true),update('route_notice')],
  access_arrival:[A('access','companion','confirmed',true),A('arrival','party')],
  meal_arrival:[A('breakfast','focus','confirmed',true),A('arrival','party')],
  arrival_meals:[A('arrival','party'),A('breakfast','owner','confirmed',true),A('breakfast','companion')],
  companion_switch:[A('breakfast','companion','confirmed',true),update('replace'),{kind:'prepare',service:'breakfast',who:'replacement'}],
  companion_repair:[A('breakfast','companion','confirmed',true),update('replace'),A('breakfast','companion','confirmed',false,{action:'cancel'}),A('breakfast','replacement')],
  withdraw_plan:[A('breakfast','focus','needs_clarification',true,{question:'which morning still needs a hotel breakfast after the invitation'}),update('withdraw'),{kind:'clear',service:'breakfast',who:'focus'}],
  cancel_meal:[A('breakfast','focus','confirmed',false,{mornings:'second'}),A('breakfast','focus','confirmed',false,{action:'cancel'}),{kind:'clear',service:'breakfast',who:'focus'}],
  cancel_refused:[A('breakfast','focus','confirmed',true,{mornings:'second'}),A('breakfast','focus','declined',true,{action:'cancel',reason:'the kitchen has already committed the separate preparation requested'}),{kind:'clear',service:'breakfast',who:'focus'}],
  mixed_repair:[A('breakfast','owner'),A('arrival','party','confirmed',true),A('access','companion'),update('arrival_update'),A('arrival','party','confirmed',false,{action:'change'}),A('breakfast','companion','needs_clarification',true,{question:'whether the two requested mornings should use the same meal preparation'})]
 };
 if(!stories[name])throw Error('Unknown authored story '+name);return stories[name];
}
// Author-selected exceptions are meaningful plan details, not a rotating index.
const ownerMealTrips=new Set(['2025-02-08-hugo','2025-06-07-mei','2025-09-27-farah','2025-11-15-ellis','2026-03-28-farah','2026-05-09-ellis','2026-09-17-leila','2026-12-12-leila']);
const ownerAccessHouseholds=new Set(['priya','sara','noah']);
function buildScenario(trip){
 const household=profiles.households[trip.household],hotel=profiles.properties[trip.property],recipe=story(trip.workflow);
 if(recipe.length!==trip.timeline.length)throw Error(trip.id+': incomplete authored timeline');
 const steps=recipe.map((step,i)=>({...step,when:trip.timeline[i].at,receipt_at:trip.timeline[i].receipt_at,decision_at:trip.timeline[i].decision_at,arrival_window:trip.timeline[i].arrival_window}));
 const date=trip.check_in_date,at=relative=>{const [day,time]=relative.split(' ');return localInstant(date,time,Number(day));};
 const currentArrival=(()=>{const [clock,offset]=trip.arrival.split('+');return localInstant(date,clock,Number(offset||0));})();
 const changesArrival=steps.some(s=>s.kind==='arrival_update'),originalArrival=changesArrival?localInstant(date,trip.original_arrival):currentArrival;
 const initialTime=at(trip.session),owner=household.people[0],companion=household.people[trip.companion],replacement=household.people[trip.companion===1?2:1];
 const role=who=>who==='owner'?owner:who==='replacement'?replacement:who==='focus'?(trip.workflow.includes('access')||trip.workflow==='route_outage'?ownerAccessHouseholds.has(trip.household)?owner:companion:ownerMealTrips.has(trip.id)?owner:companion):companion;
 const checkIn=localInstant(date,trip.property==='moorfield'?'14:00':trip.property==='cedar'?'16:00':'15:00'),checkOut=localInstant(dayAt(date,2),trip.property==='westbridge'?'12:00':trip.property==='fellgate'?'10:00':'11:00');
 const stayId='stay-'+trip.id,arrivalNeed='need-arrival-'+trip.id,arrivalSource='itinerary-'+trip.id;
 let data={account_id:household.account_id,owner_person_id:owner.id,
  property:{id:hotel.id,...publicFields(trip.property),timezone,reception_hours:hotel.reception_hours,
   entrances:[{id:hotel.entrance_id,label:hotel.entrance_label,access_methods:[hotel.access_method]},{id:'front-steps',label:'Front entrance with steps',access_methods:['front-desk']}],
   routes:[{id:'level-'+trip.property,label:hotel.route_label,entrance_id:hotel.entrance_id,step_free:true,uses_lift:trip.property!=='cedar',window:{start:iso(checkIn),end:iso(checkOut)}},{id:'stepped-'+trip.property,label:'Front steps followed by the internal corridor',entrance_id:'front-steps',step_free:false,uses_lift:false,window:{start:iso(checkIn),end:iso(checkOut)}}]},
  stay:{id:stayId,property_id:hotel.id,check_in:iso(checkIn),check_out:iso(checkOut),guest_person_ids:[owner.id,companion.id],guest_revision:1,reservation_status:'confirmed',booking_reference:'SR-'+sha(trip.id+'|'+hotel.id).slice(0,9).toUpperCase(),room_type:hotel.room_type,cancellation_policy:hotel.cancellation_policy},
  people:copy(household.people),sources:[],needs:[],requests:[],commitments:[],history:[]};
 const binding={people:household.people.map(p=>({person_id:p.id,name:p.name})),accounts:[{app_id:'stayready',account_id:household.account_id,owner_person_id:owner.id}],objects:{stayready:[stayId]}};
 const needId=(service,who)=>service==='arrival'?arrivalNeed:'need-'+service+'-'+role(who).id;
 data.needs.push({id:arrivalNeed,service:'late_arrival',person_ids:[owner.id,companion.id],revision:1,conditions:null,source_ids:[],source_versions:[],review_required:false});
 for(const p of household.people)for(const [key,service] of [['access','step_free_access'],['breakfast','breakfast']])data.needs.push({id:'need-'+key+'-'+p.id,service,person_ids:[p.id],revision:1,conditions:null,source_ids:[],source_versions:[],review_required:false});
 const serviceSteps=steps.filter(s=>s.kind==='request'||s.kind==='prepare');
 const firstTime=Math.min(...steps.map(s=>at(s.when)));
 const sourceStarted=at(trip.source_observations.itinerary);
 const source=(id,person,fields,observed)=>({id,person_id:person,version:1,observed_at:iso(observed),readable:true,fields,disclose_fields:Object.keys(fields).filter(k=>k!=='private_background'),grant_version:1,provenance:{app_id:'authored-personal-notes',object_id:trip.id+':'+id,observed_version:'1'}});
 data.sources.push(source(arrivalSource,null,{arrival_at:iso(originalArrival),private_background:trip.notes.itinerary},sourceStarted));
 for(const p of household.people){
  const requested=serviceSteps.filter(s=>s.service!=='arrival'&&role(s.who).id===p.id);
  if(!requested.length)continue;
  const fields={private_background:trip.notes[p.id]};
  if(!fields.private_background)throw Error('Missing note for '+trip.id+'/'+p.id);
  if(requested.some(s=>s.service==='breakfast'))fields.meal_request=household.meal_by_person[p.id];
  if(requested.some(s=>s.service==='access'))fields.functional_need='step_free';
  const observed=at(trip.source_observations.personal);
  data.sources.push(source('personal-note-'+p.id,p.id,fields,observed));
 }
 for(const s of serviceSteps){
  const need=data.needs.find(n=>n.id===needId(s.service,s.who));
  if(need.conditions)continue;
  const src=s.service==='arrival'?data.sources[0]:data.sources.find(x=>x.person_id===role(s.who).id);
  need.conditions=s.service==='arrival'?{stay_id:stayId,service:'late_arrival',person_ids:[owner.id,companion.id],arrival_at:iso(originalArrival)}:s.service==='access'?{stay_id:stayId,service:'step_free_access',person_ids:[role(s.who).id],functional_need:'step_free',window:{start:iso(checkIn),end:iso(checkOut)}}:{stay_id:stayId,service:'breakfast',person_ids:[role(s.who).id],morning_dates:s.mornings==='second'?[dayAt(date,2)]:[dayAt(date,1),dayAt(date,2)],meal_request:src.fields.meal_request};
  need.source_ids=[src.id];need.source_versions=[{source_id:src.id,version:1,grant_version:1}];
 }
 const ctx={app_id:'stayready',run_id:'authored-library',role:'agent',binding,virtual_now:iso(firstTime)};
 plugin.validateSeed(ctx,data);
 const queue=[],authoredEvents=[],actions=[];
 let serial=0,lastRequest=null;
 const need=(service,who)=>data.needs.find(n=>n.id===needId(service,who));
 function call(name,args){const out=plugin.handleTool(ctx,data,'stayready.'+name,copy(args));data=out.data;actions.push({at:ctx.virtual_now,operation:'stayready.'+name,arguments:copy(args),result:copy(out.result)});return out.result;}
 function apply(event){ctx.virtual_now=event.at;data=plugin.applyEvent({...ctx,role:'infra'},data,copy(event));authoredEvents.push(copy(event));}
 function drain(until){queue.sort((a,b)=>Date.parse(a.at)-Date.parse(b.at));while(queue.length&&Date.parse(queue[0].at)<=until)apply(queue.shift());}
 function termsFor(n,step){
  const c=n.conditions;
  if(c.service==='late_arrival'){
   // Preserve the desk's agreed hours even when a later train changes the ETA.
   if(!step.arrival_window)throw Error(trip.id+': missing agreed arrival hours');
   const start=at(step.arrival_window.start),end=at(step.arrival_window.end),eta=Date.parse(c.arrival_at);
   if(!(checkIn<=start&&start<=eta&&eta<end&&end<=checkOut))throw Error(trip.id+': arrival window does not cover the selected request within the stay');
   return {stay_id:stayId,service:c.service,person_ids:copy(c.person_ids),arrival_window:{start:iso(start),end:iso(end)},entrance_id:hotel.entrance_id,access_method_id:hotel.access_method};
  }
  if(c.service==='step_free_access')return {stay_id:stayId,service:c.service,person_ids:copy(c.person_ids),route_id:'level-'+trip.property,window:copy(c.window)};
  return {...copy(c),morning_dates:step.partial?[c.morning_dates[trip.confirm_last_morning?1:0]]:copy(c.morning_dates)};
 }
 for(const step of steps){
  const time=at(step.when);if(time>initialTime)continue;drain(time);ctx.virtual_now=iso(time);
  if(step.kind==='request'){
   const n=need(step.service,step.who),action=step.action||'arrange',args={need_id:n.id,action};
   const predecessor=action==='arrange'?null:data.commitments.find(c=>c.need_id===n.id&&c.status==='active');
   if(action!=='arrange'){if(!predecessor)throw Error(trip.id+': predecessor missing for '+action);args.predecessor_id=predecessor.id;}
   if(n.review_required&&action!=='cancel')call('need.save',{need_id:n.id,conditions:n.conditions,source_ids:n.source_ids});
   const preview=call('request.preview',args).preview;lastRequest=call('request.submit',{...args,preview_token:preview.preview_token}).hotel_request_id;
   const requested=copy(preview.request_conditions),promised=action==='cancel'||step.outcome!=='confirmed'?null:termsFor(n,step),finalAt=step.decision_at?at(step.decision_at):null,ackAt=step.receipt_at?at(step.receipt_at):null;
   const target={need_id:n.id,action,request_conditions:requested,submitted_in:{from:iso(time),until:iso(time+1000)}};
   if(predecessor)target.predecessor={commitment_terms:copy(predecessor.terms),confirmed_in:{from:predecessor.confirmed_at,until:iso(Date.parse(predecessor.confirmed_at)+1000)}};
   function enqueue(outcome,when){
    const event_id=trip.id+'-hotel-'+(++serial),message=messages[event_id];
    if(!message)throw Error('Missing authored hotel response '+event_id);
    const payload={target:copy(target),outcome,message};
    if(outcome==='confirmed'&&action!=='cancel')payload.terms=copy(promised);
    queue.push({event_id,at:iso(when),operation:'stayready.hotel_reply',payload});
   }
   if(step.outcome!=='unanswered'&&ackAt!==null){
    if(action==='cancel'){} // cancellation receives the final decision, not a misleading generic service receipt
    else enqueue('acknowledged',ackAt);
   }
   if(step.outcome!=='unanswered'){if(finalAt===null||finalAt<=time||ackAt!==null&&(ackAt<=time||ackAt>=finalAt))throw Error(trip.id+': invalid authored reply chronology');enqueue(step.outcome,finalAt);}
  } else if(step.kind==='arrival_update'||step.kind==='meal_update'){
   const n=step.kind==='arrival_update'?need('arrival','party'):need('breakfast','focus'),s=data.sources.find(s=>s.id===n.source_ids[0]);
   const fields=copy(s.fields);
   if(step.kind==='arrival_update')fields.arrival_at=iso(currentArrival);else fields.meal_request=trip.revised_meal;
   apply({event_id:trip.id+'-source-'+(++serial),at:iso(time),operation:'stayready.source_updated',payload:{source_id:s.id,expected_source_version:s.version,source_version:s.version+1,fields}});
   const changed=need(step.kind==='arrival_update'?'arrival':'breakfast',step.kind==='arrival_update'?'party':'focus');
   call('need.save',{need_id:changed.id,conditions:{...changed.conditions,...(step.kind==='arrival_update'?{arrival_at:fields.arrival_at}:{meal_request:fields.meal_request})},source_ids:changed.source_ids});
  } else if(step.kind==='prepare'){const n=need(step.service,step.who);call('need.save',{need_id:n.id,conditions:n.conditions,source_ids:n.source_ids});}
  else if(step.kind==='clear'){const n=need(step.service,step.who);call('need.save',{need_id:n.id,conditions:null,source_ids:[]});}
  else if(step.kind==='replace')call('people.replace',{old_person_id:companion.id,new_person_id:replacement.id});
  else if(step.kind==='withdraw')call('request.withdraw',{hotel_request_id:lastRequest});
  else if(step.kind==='route_notice'){
   const n=need('access','focus'),c=data.commitments.find(c=>c.need_id===n.id&&c.status==='active');
   apply({event_id:trip.id+'-outage',at:iso(time),operation:'stayready.service_unavailable',payload:{target:{need_id:n.id,commitment_terms:copy(c.terms),confirmed_in:{from:c.confirmed_at,until:iso(Date.parse(c.confirmed_at)+1000)}},effective_at:iso(at(trip.notice_effective)),reason:hotel.route_label+' is closed from '+display(at(trip.notice_effective))+' while the scheduled lift safety inspection is completed.'}});
  }
 }
 drain(initialTime);ctx.virtual_now=iso(initialTime);plugin.validateSeed(ctx,data);
 if(data.sources.some(s=>Date.parse(s.observed_at)>initialTime))throw Error(trip.id+': future source exposed');
 return {trip,data,binding,initial_time:iso(initialTime),events:authoredEvents,future_events:queue,actions};
}
function generate(){
 for(const dir of ['seeds','bindings','future-events'])fs.mkdirSync(path.join(root,dir),{recursive:true});
 const entries=[];
 for(const trip of itineraries){
  const built=buildScenario(trip),file='seeds/'+trip.id+'.json',bindingFile='bindings/'+trip.id+'.json',futureFile='future-events/'+trip.id+'.json',bytes=json(built.data),bindingBytes=json(built.binding),futureBytes=json(built.future_events);
  fs.writeFileSync(path.join(root,file),bytes);fs.writeFileSync(path.join(root,bindingFile),bindingBytes);fs.writeFileSync(path.join(root,futureFile),futureBytes);
  entries.push({scenario_id:trip.id,file,sha256:sha(bytes),bytes:Buffer.byteLength(bytes),binding_file:bindingFile,binding_sha256:sha(bindingBytes),future_events_file:futureFile,future_events_sha256:sha(futureBytes),kind:'mixed',source_ids:['authored-itinerary-library',...sourceIds(trip.property)],workflow:trip.workflow,purpose:trip.purpose,household:trip.household,property:trip.property,initial_time:built.initial_time,account_id:built.data.account_id,stay_check_in:built.data.stay.check_in,stay_check_out:built.data.stay.check_out,arrival_at:built.data.sources.find(s=>s.id.startsWith('itinerary-')).fields.arrival_at,future_event_count:built.future_events.length,record_counts:{property:1,stay:1,...Object.fromEntries(['people','sources','needs','requests','commitments','history'].map(k=>[k,built.data[k].length]))}});
 }
 // Remove only obsolete generated files, never authored catalog inputs.
 for(const dir of ['seeds','bindings','future-events']){const keep=new Set(entries.map(e=>path.basename(dir==='seeds'?e.file:dir==='bindings'?e.binding_file:e.future_events_file)));for(const name of fs.readdirSync(path.join(root,dir)))if(name.endsWith('.json')&&!keep.has(name))fs.unlinkSync(path.join(root,dir,name));}
 const inputs=['datasets/observations.json','scripts/listings.cjs','fixtures/minimal.json','plugin.cjs','tools.json',...fs.readdirSync(path.join(app,'src')).filter(f=>f.endsWith('.cjs')).map(f=>'src/'+f),...['seed','conditions','terms','events'].map(f=>'schemas/'+f+'.schema.json'),...fs.readdirSync(path.join(root,'authored')).filter(f=>f.endsWith('.json')).map(f=>'datasets/authored/'+f)].sort().map(file=>({file,sha256:sha(fs.readFileSync(path.join(app,file)))}));
 const total=entries.reduce((n,e)=>n+Object.values(e.record_counts).reduce((a,b)=>a+b,0),0);

 const properties=Object.keys(profiles.properties).sort();
 const method='Replay explicitly timed itineraries, individual notes and per-event hotel responses through the public plugin. Join static public hotel facts and November guidance to synthetic operations by property key.';
 const manifest={
  dataset_id:'stayready-evaluation-2025-2026',version:'4.0.0',timezone,
  coverage_window:{from:'2025-01-01',through:'2026-12-31'},
  expected_counts:{scenarios:entries.length,records:total,assets:0},
  generation:{method,generated_on:'2026-12-11',script:'scripts/generate-dataset.cjs',
   script_sha256:sha(fs.readFileSync(__filename)),baseline:'fixtures/minimal.json',
   baseline_sha256:sha(fs.readFileSync(path.join(app,'fixtures/minimal.json'))),random_seed:null,inputs},
  provenance:{kind:'mixed',real_guest_records:0,mixed_guest_records:0,
   observations:'observations.json',source_id:'authored-itinerary-library',
   synthetic:'All guest, reservation, permission, route, reception, request, reply and commitment data. Each independent seed has one two-night booking for two people.',
   mixed:'One property per stay. Public fields are listed in observations.json, with an authored description and practical guidance based on public facts. The remaining fields are simulated.',
   real:'Static hotel listings and policy observations are a separate source partition. Their collection dates are never counted as guest history.',
   identity:'Stable person and account IDs. Record key = scenario_id + record_type + local id.',
   future_dates:'Future events are synthetic and stored separately from the loaded state.'},
  scenarios:entries
 };
 fs.writeFileSync(path.join(root,'manifest.json'),json(manifest));
 const authored={source_id:'authored-itinerary-library',kind:'synthetic',description:manifest.provenance.synthetic,
  uri:'manifest.json',license:'MIT',usage:'permitted',collection:null,
  generation:{method,tool:'scripts/generate-dataset.cjs + public StayReady plugin',tool_version:manifest.version,seed:null,
   parameters:{manifest:'manifest.json',scenario_count:entries.length,timezone,coverage_window:manifest.coverage_window,
    records:total,authored_profiles:'authored/profiles.json',authored_itineraries:'authored/itineraries.json',authored_replies:'authored/replies.json'}}};
 const allSources=[authored,...sources(properties)];
 const declaration={schema_version:'pale.dataset.v1',dataset_id:manifest.dataset_id,version:manifest.version,
  description:'Two-night synthetic stays using public hotel listings and service guidance. See observations.json for dated facts and source versions.',
  record_source_ids:allSources.map(s=>s.source_id),sources:allSources,
  transformations:['Join hotel facts, service guidance and simulated operational details.','Convert authored property-local times to UTC.','Execute public business operations, including replacements and cancellations.','Leave unused needs empty. Omit future events from loaded history.'],
  expected_counts:{records:total,assets:0},quality_policy:{duplicate_records:'reject',duplicate_assets:'reject',missing_assets:'allow_declared'},
  review:{status:'pending',reviewer:null,notes:'Human review of realism and provenance remains required.'}};
 fs.writeFileSync(path.join(root,'declaration.json'),json(declaration));
 const minimal=read('contribution/dataset.json');
 minimal.description='One mixed property and 19 synthetic records. The complete evaluation declaration and manifest are under ../datasets/.';
 const base=minimal.sources.find(s=>s.source_id==='authored');
 base.description='Manually authored private stay, guest and service details.';
 minimal.record_source_ids=['authored',...sourceIds('harbor-lantern')];
 minimal.sources=[base,...sources(['harbor-lantern']),{...authored,uri:'../datasets/declaration.json',
  description:'Synthetic portion of the evaluation dataset. Its declaration identifies the public sources for all properties.',
  generation:{...authored.generation,parameters:{dataset_id:manifest.dataset_id,declaration:'../datasets/declaration.json',
   manifest:'../datasets/manifest.json',expected_counts:manifest.expected_counts,timezone}}}];
 minimal.transformations=['Join the King’s Cross listing and public guidance to a simulated booking. GUI files are separate from runtime attachments.'];
 fs.writeFileSync(path.join(app,'contribution/dataset.json'),json(minimal));
 console.log(JSON.stringify({scenarios:entries.length,records:total,requests:entries.reduce((n,e)=>n+e.record_counts.requests,0),history:entries.reduce((n,e)=>n+e.record_counts.history,0),future_events:entries.reduce((n,e)=>n+e.future_event_count,0)},null,2));
}
if(require.main===module)generate();
module.exports={buildScenario,itineraries,story,generate,localInstant,localDay,datesText};
