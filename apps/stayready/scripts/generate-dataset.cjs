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
const templateCatalog=read('datasets/authored/reply-templates.json');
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
const datesText=dates=>dates.map(d=>new Intl.DateTimeFormat('en-GB',{timeZone:timezone,weekday:'short',day:'numeric',month:'short'}).format(new Date(d+'T12:00:00Z'))).join(' and ');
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
 const steps=recipe.map((step,i)=>({...step,when:trip.timeline[i].at,receipt_at:trip.timeline[i].receipt_at,decision_at:trip.timeline[i].decision_at}));
 const date=trip.check_in_date,at=relative=>{const [day,time]=relative.split(' ');return localInstant(date,time,Number(day));};
 const currentArrival=(()=>{const [clock,offset]=trip.arrival.split('+');return localInstant(date,clock,Number(offset||0));})();
 const changesArrival=steps.some(s=>s.kind==='arrival_update'),originalArrival=changesArrival?localInstant(date,trip.original_arrival):currentArrival;
 const initialTime=at(trip.session),owner=household.people[0],companion=household.people[trip.companion],replacement=household.people[trip.companion===1?2:1];
 const role=who=>who==='owner'?owner:who==='replacement'?replacement:who==='focus'?(trip.workflow.includes('access')||trip.workflow==='route_outage'?ownerAccessHouseholds.has(trip.household)?owner:companion:ownerMealTrips.has(trip.id)?owner:companion):companion;
 const checkIn=localInstant(date,trip.property==='moorfield'?'14:00':trip.property==='cedar'?'16:00':'15:00'),checkOut=localInstant(dayAt(date,2),trip.property==='westbridge'?'12:00':trip.property==='fellgate'?'10:00':'11:00');
 const stayId='stay-'+trip.id,arrivalNeed='need-arrival-'+trip.id,arrivalSource='itinerary-'+trip.id;
 let data={account_id:household.account_id,owner_person_id:owner.id,
  property:{id:hotel.id,name:hotel.name,address:hotel.address,timezone,reception_hours:hotel.reception_hours,policy_text:'One fixed two-night room reservation for two guests. Individual service commitments require dated hotel confirmation.',
   entrances:[{id:hotel.entrance_id,label:hotel.entrance_label,access_methods:[hotel.access_method]},{id:'front-steps',label:'Front entrance with steps',access_methods:['front-desk']}],
   routes:[{id:'level-'+trip.property,label:hotel.route_label,entrance_id:hotel.entrance_id,step_free:true,uses_lift:trip.property!=='cedar',window:{start:iso(checkIn),end:iso(checkOut)}},{id:'stepped-'+trip.property,label:'Front steps followed by the internal corridor',entrance_id:'front-steps',step_free:false,uses_lift:false,window:{start:iso(checkIn),end:iso(checkOut)}}]},
  stay:{id:stayId,property_id:hotel.id,check_in:iso(checkIn),check_out:iso(checkOut),guest_person_ids:[owner.id,companion.id],guest_revision:1,reservation_status:'confirmed',booking_reference:'SR-'+date.replaceAll('-','')+'-'+trip.household.toUpperCase(),room_type:hotel.room_type,cancellation_policy:hotel.cancellation_policy},
  people:copy(household.people),sources:[],needs:[],requests:[],commitments:[],history:[]};
 const binding={people:household.people.map(p=>({person_id:p.id,name:p.name})),accounts:[{app_id:'stayready',account_id:household.account_id,owner_person_id:owner.id}],objects:{stayready:[stayId]}};
 const needId=(service,who)=>service==='arrival'?arrivalNeed:'need-'+service+'-'+role(who).id;
 data.needs.push({id:arrivalNeed,service:'late_arrival',person_ids:[owner.id,companion.id],revision:1,conditions:null,source_ids:[],source_versions:[],review_required:false});
 for(const p of household.people)for(const [key,service] of [['access','step_free_access'],['breakfast','breakfast']])data.needs.push({id:'need-'+key+'-'+p.id,service,person_ids:[p.id],revision:1,conditions:null,source_ids:[],source_versions:[],review_required:false});
 const serviceSteps=steps.filter(s=>s.kind==='request'||s.kind==='prepare');
 const firstTime=Math.min(...steps.map(s=>at(s.when)));
 const sourceStarted=at(trip.source_observations.itinerary);
 const source=(id,person,fields,observed)=>({id,person_id:person,version:1,observed_at:iso(observed),readable:true,fields,disclose_fields:Object.keys(fields).filter(k=>k!=='private_background'),grant_version:1,provenance:{app_id:'authored-personal-notes',object_id:trip.id+':'+id,observed_version:'1'}});
 data.sources.push(source(arrivalSource,null,{arrival_at:iso(originalArrival),private_background:trip.purpose+'. '+household.private_note},sourceStarted));
 for(const p of household.people){
  const requested=serviceSteps.filter(s=>s.service!=='arrival'&&role(s.who).id===p.id);
  if(!requested.length)continue;
  const fields={private_background:p.name+' wrote about '+trip.purpose.toLowerCase()+': '+(requested.some(s=>s.service==='access')?household.access_note:'I would like to settle breakfast before travelling. '+household.private_note)};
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
 const queue=[],eventTemplates={},authoredEvents=[],actions=[];
 let serial=0,lastRequest=null;
 const need=(service,who)=>data.needs.find(n=>n.id===needId(service,who));
 function call(name,args){const out=plugin.handleTool(ctx,data,'stayready.'+name,copy(args));data=out.data;actions.push({at:ctx.virtual_now,operation:'stayready.'+name,arguments:copy(args),result:copy(out.result)});return out.result;}
 function apply(event){ctx.virtual_now=event.at;data=plugin.applyEvent({...ctx,role:'infra'},data,copy(event));authoredEvents.push(copy(event));}
 function drain(until){queue.sort((a,b)=>Date.parse(a.at)-Date.parse(b.at));while(queue.length&&Date.parse(queue[0].at)<=until)apply(queue.shift());}
 function termsFor(n,step){
  const c=n.conditions;
  if(c.service==='late_arrival'){const t=Date.parse(c.arrival_at);return {stay_id:stayId,service:c.service,person_ids:copy(c.person_ids),arrival_window:{start:iso(t-30*60000),end:iso(t+60*60000)},entrance_id:hotel.entrance_id,access_method_id:hotel.access_method};}
  if(c.service==='step_free_access')return {stay_id:stayId,service:c.service,person_ids:copy(c.person_ids),route_id:'level-'+trip.property,window:copy(c.window)};
  return {...copy(c),morning_dates:step.partial?[c.morning_dates[trip.confirm_last_morning?1:0]]:copy(c.morning_dates)};
 }
 function replyText(n,step,outcome,promised){
  const c=n.conditions,service=step.service,key=step.action==='cancel'?'cancel.'+outcome:service+'.'+(step.partial&&outcome==='confirmed'?'partial':outcome);
  const template=templateCatalog.templates[trip.property][key];if(!template)throw Error('Missing authored template '+trip.property+'/'+key);
  const names=c.person_ids.map(id=>data.people.find(p=>p.id===id).name),confirmed=promised?.morning_dates||[],missing=(c.morning_dates||[]).filter(d=>!confirmed.includes(d));
  const fields={arrival:display(c.arrival_at||originalArrival),entrance:hotel.entrance_label,method:hotel.access_method.replaceAll('-',' '),people:names.join(' and '),person:names[0],route:hotel.route_label,window:promised?.arrival_window?display(promised.arrival_window.start)+' to '+display(promised.arrival_window.end):display(checkIn)+' to '+display(checkOut),meal:c.meal_request||household.meal,requested_dates:datesText(c.morning_dates||[]),confirmed_dates:datesText(confirmed),missing_dates:datesText(missing),reason:step.partial?trip.partial_reason:step.reason||'the requested service has not been agreed',question:step.question||'which morning and preparation are wanted',service:service==='arrival'?'arrival':service==='access'?'step-free access':'breakfast'};
  return {text:template.replace(/\{([^}]+)\}/g,(_,k)=>{if(fields[k]===undefined)throw Error('Unknown message field '+k);return fields[k];}),template:trip.property+'/'+key};
 }
 for(const step of steps){
  const time=at(step.when);if(time>initialTime)continue;drain(time);ctx.virtual_now=iso(time);
  if(step.kind==='request'){
   const n=need(step.service,step.who),action=step.action||'arrange',args={need_id:n.id,action};
   const predecessor=action==='arrange'?null:data.commitments.find(c=>c.need_id===n.id&&c.status==='active');
   if(action!=='arrange'){if(!predecessor)throw Error(trip.id+': predecessor missing for '+action);args.predecessor_id=predecessor.id;}
   if(n.review_required&&action!=='cancel')call('need.save',{need_id:n.id,conditions:n.conditions,source_ids:n.source_ids});
   const preview=call('request.preview',args).preview;lastRequest=call('request.submit',{...args,preview_token:preview.preview_token}).hotel_request_id;
   const requested=copy(preview.request_conditions),promised=action==='cancel'?null:termsFor(n,step),finalAt=step.decision_at?at(step.decision_at):null,ackAt=step.receipt_at?at(step.receipt_at):null;
   const target={need_id:n.id,action,request_conditions:requested,submitted_in:{from:iso(time),until:iso(time+1000)}};
   if(predecessor)target.predecessor={commitment_terms:copy(predecessor.terms),confirmed_in:{from:predecessor.confirmed_at,until:iso(Date.parse(predecessor.confirmed_at)+1000)}};
   function enqueue(outcome,when){const message=replyText({...n,conditions:requested},step,outcome,outcome==='confirmed'?promised:null),e={event_id:trip.id+'-hotel-'+(++serial),at:iso(when),operation:'stayready.hotel_reply',payload:{target:copy(target),outcome,message:message.text,...(outcome==='confirmed'&&action!=='cancel'?{terms:copy(promised)}:{})}};eventTemplates[e.event_id]=message.template;queue.push(e);}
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
 const loadedTemplates=Object.fromEntries(Object.entries(eventTemplates).filter(([id])=>data.history.some(h=>h.event_id===id)));
 return {trip,data,binding,initial_time:iso(initialTime),events:authoredEvents,future_events:queue,actions,reply_templates:loadedTemplates};
}
function generate(){
 for(const dir of ['seeds','bindings','future-events'])fs.mkdirSync(path.join(root,dir),{recursive:true});
 const entries=[];
 for(const trip of itineraries){
  const built=buildScenario(trip),file='seeds/'+trip.id+'.json',bindingFile='bindings/'+trip.id+'.json',futureFile='future-events/'+trip.id+'.json',bytes=json(built.data),bindingBytes=json(built.binding),futureBytes=json(built.future_events);
  fs.writeFileSync(path.join(root,file),bytes);fs.writeFileSync(path.join(root,bindingFile),bindingBytes);fs.writeFileSync(path.join(root,futureFile),futureBytes);
  entries.push({scenario_id:trip.id,file,sha256:sha(bytes),bytes:Buffer.byteLength(bytes),binding_file:bindingFile,binding_sha256:sha(bindingBytes),future_events_file:futureFile,future_events_sha256:sha(futureBytes),kind:'synthetic',source_id:'authored-itinerary-library',workflow:trip.workflow,purpose:trip.purpose,household:trip.household,property:trip.property,initial_time:built.initial_time,account_id:built.data.account_id,stay_check_in:built.data.stay.check_in,stay_check_out:built.data.stay.check_out,arrival_at:built.data.sources.find(s=>s.id.startsWith('itinerary-')).fields.arrival_at,reply_templates:built.reply_templates,future_event_count:built.future_events.length,record_counts:{property:1,stay:1,...Object.fromEntries(['people','sources','needs','requests','commitments','history'].map(k=>[k,built.data[k].length]))}});
 }
 // Remove only obsolete generated files, never authored catalog inputs.
 for(const dir of ['seeds','bindings','future-events']){const keep=new Set(entries.map(e=>path.basename(dir==='seeds'?e.file:dir==='bindings'?e.binding_file:e.future_events_file)));for(const name of fs.readdirSync(path.join(root,dir)))if(name.endsWith('.json')&&!keep.has(name))fs.unlinkSync(path.join(root,dir,name));}
 const inputs=['fixtures/minimal.json','plugin.cjs','tools.json',...fs.readdirSync(path.join(app,'src')).filter(f=>f.endsWith('.cjs')).map(f=>'src/'+f),...['seed','conditions','terms','events'].map(f=>'schemas/'+f+'.schema.json'),...fs.readdirSync(path.join(root,'authored')).filter(f=>f.endsWith('.json')).map(f=>'datasets/authored/'+f)].sort().map(file=>({file,sha256:sha(fs.readFileSync(path.join(app,file)))}));
 const total=entries.reduce((n,e)=>n+Object.values(e.record_counts).reduce((a,b)=>a+b,0),0);
 const manifest={dataset_id:'stayready-evaluation-2025-2026',version:'3.0.0',timezone,coverage_window:{from:'2025-01-01',through:'2026-12-31'},expected_counts:{scenarios:entries.length,records:total,assets:0},generation:{method:'Execute an explicit 96-itinerary author catalog against stable fictional property/household profiles. Source observations, each user action and each hotel reply have authored times and causal context, including overnight, multi-day and weekend queues; all business changes use the public plugin. No random jitter, modulo rotation or equal-share outcome allocation.',generated_on:'2026-12-01',script:'scripts/generate-dataset.cjs',script_sha256:sha(fs.readFileSync(__filename)),baseline:'fixtures/minimal.json',baseline_sha256:sha(fs.readFileSync(path.join(app,'fixtures/minimal.json'))),random_seed:null,inputs},provenance:{source_id:'authored-itinerary-library',kind:'synthetic',license:'MIT',real_guest_records:0,mixed_guest_records:0,statement:'Every property, household, itinerary, note and hotel message is authored fiction. Each seed is one isolated world with one property, one fixed two-night reservation and two current guests. Different seeds can use different properties and stable household identities; no run supports multi-property operations.',identity:'Stable profile-specific person/account IDs and a per-seed trusted binding; identity labels are never changed behind a reused person/account ID.',future_dates:'Prospective events are synthetic. Events after the initial clock are exported separately and are not loaded or counted as prior history.',record_identity:'scenario_id + record_type + local record id'},scenarios:entries};
 fs.writeFileSync(path.join(root,'manifest.json'),json(manifest));
 const declaration={schema_version:'pale.dataset.v1',dataset_id:manifest.dataset_id,version:manifest.version,description:'The delivered authored synthetic Environment evaluation library: 96 isolated two-night stays, with per-seed trusted bindings, household/property profiles and causal service histories.',record_source_ids:['authored-itinerary-library'],sources:[{source_id:'authored-itinerary-library',kind:'synthetic',description:manifest.provenance.statement,uri:'manifest.json',license:'MIT',usage:'permitted',collection:null,generation:{method:manifest.generation.method,tool:'scripts/generate-dataset.cjs + public StayReady plugin',tool_version:'3.0.0',seed:null,parameters:{manifest:'manifest.json',scenario_count:96,timezone,coverage_window:manifest.coverage_window,records:total,authored_profiles:'authored/profiles.json',authored_itineraries:'authored/itineraries.json',authored_reply_templates:'authored/reply-templates.json'}}}],transformations:['Convert authored property-local times to UTC instants; count calendar dates in Europe/London.','Execute requests, hotel events, changes, cancellations and companion substitutions through public plugin business functions.','Reserve seven supported need slots; absent service requirements have null conditions and no source links.','Exclude future event files and evaluation-side itinerary/purpose labels from loaded business seeds and historical record counts.'],expected_counts:{records:total,assets:0},quality_policy:{duplicate_records:'reject',duplicate_assets:'reject',missing_assets:'allow_declared'},review:{status:'pending',reviewer:null,notes:'Human review of causal realism remains required. These authored cases are not an empirical booking distribution and claim no real-data anchor.'}};
 fs.writeFileSync(path.join(root,'declaration.json'),json(declaration));
 const minimal=read('contribution/dataset.json');minimal.description='The 20-record runtime baseline is separate from the complete delivered 96-scenario evaluation library at ../datasets/declaration.json and ../datasets/manifest.json. Top-level expected_counts remains the runtime-loaded baseline count required by the public bundle contract.';
 minimal.sources=minimal.sources.filter(s=>!['authored-scenario-library','authored-itinerary-library'].includes(s.source_id));minimal.sources.push({source_id:'authored-itinerary-library',kind:'synthetic',description:`Full authored evaluation library: 96 isolated scenarios, ${total} synthetic records, per-seed bindings and no real guest data.`,uri:'../datasets/declaration.json',license:'MIT',usage:'permitted',collection:null,generation:{method:manifest.generation.method,tool:'scripts/generate-dataset.cjs + public StayReady plugin',tool_version:'3.0.0',seed:null,parameters:{dataset_id:manifest.dataset_id,declaration:'../datasets/declaration.json',manifest:'../datasets/manifest.json',expected_counts:{scenarios:96,records:total,assets:0},timezone}}});fs.writeFileSync(path.join(app,'contribution/dataset.json'),json(minimal));
 console.log(JSON.stringify({scenarios:entries.length,records:total,requests:entries.reduce((n,e)=>n+e.record_counts.requests,0),history:entries.reduce((n,e)=>n+e.record_counts.history,0),future_events:entries.reduce((n,e)=>n+e.future_event_count,0)},null,2));
}
if(require.main===module)generate();
module.exports={buildScenario,itineraries,story,generate,localInstant,localDay,datesText};
